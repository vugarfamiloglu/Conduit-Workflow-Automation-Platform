/**
 * Workflow execution engine.
 *
 * Lifecycle for one execution:
 *
 *   1. topo-sort the graph so every node runs after its predecessors
 *   2. for each node in order:
 *      a. resolve `{{ steps.X.path }}` templates inside the node's config
 *         against the outputs already produced
 *      b. call the node's `run(ctx)`
 *      c. persist its input/output/status to `run_nodes`
 *   3. mark the run succeeded/failed and persist `finished_at`
 *
 * Branching: the graph is a DAG. The engine doesn't have explicit conditional
 * branches yet; any node can have multiple downstream edges and they all
 * receive that node's output. Filter logic belongs inside transform_js.
 *
 * Cycles are detected up front: a workflow with a cycle is rejected at run
 * time, not silently looped on.
 */
import { db, uuid } from './db';
import { getNode } from './nodes';
import type { ExecCtx } from './nodes/kinds';
import type { Graph, GraphNode, Run, RunNode } from './types';

export interface StartOptions {
  workflowId: string;
  triggerKind: Run['trigger_kind'];
  triggerPayload: any;
}

export async function executeWorkflow(opts: StartOptions): Promise<{ runId: string; status: Run['status']; error: string | null }> {
  const d = db();

  // Load + parse workflow.
  const wfRow = d.prepare(`SELECT * FROM workflows WHERE id = ?`).get(opts.workflowId) as any;
  if (!wfRow) throw new Error('workflow not found');
  const graph: Graph = JSON.parse(wfRow.graph_json);
  const order = topoSort(graph);
  if (!order) throw new Error('workflow graph has a cycle');

  // Create the Run row.
  const runId = uuid();
  d.prepare(`INSERT INTO runs(id, workflow_id, status, trigger_kind, trigger_payload, started_at)
             VALUES(?, ?, 'running', ?, ?, datetime('now'))`)
    .run(runId, opts.workflowId, opts.triggerKind, JSON.stringify(opts.triggerPayload ?? null));

  // Persist a row per node as pending so the UI can render the trace immediately.
  for (const n of order) {
    d.prepare(`INSERT INTO run_nodes(id, run_id, node_id, node_kind, status, input_json, output_json)
               VALUES(?, ?, ?, ?, 'pending', 'null', 'null')`)
      .run(uuid(), runId, n.id, n.kind);
  }

  // Step outputs accumulate as we run. Keys = node id (and "trigger" for the
  // initial payload so templates can write {{ trigger.body.email }}).
  const steps: Record<string, any> = { trigger: opts.triggerPayload };
  // Map node-id → edge predecessor id so we can pull the input.
  const predOf = new Map<string, string | null>();
  for (const n of order) {
    const pred = graph.edges.find((e) => e.to === n.id);
    predOf.set(n.id, pred ? pred.from : null);
  }

  let finalStatus: Run['status'] = 'succeeded';
  let finalError: string | null = null;

  for (const node of order) {
    const def = getNode(node.kind);
    if (!def) {
      finishNode(runId, node.id, 'failed', null, null, `unknown node kind: ${node.kind}`);
      finalStatus = 'failed';
      finalError = `unknown node kind: ${node.kind}`;
      break;
    }

    const inputFrom = predOf.get(node.id);
    const input = inputFrom != null ? steps[inputFrom] : opts.triggerPayload;
    const resolvedConfig = resolveTemplates(node.config ?? {}, { ...steps, trigger: opts.triggerPayload, input });

    startNode(runId, node.id, input);
    const ctx: ExecCtx = {
      input,
      config: resolvedConfig,
      steps,
      trigger: opts.triggerPayload,
      log: (level, message, data) => {
        // Append to the node's output as a structured log entry.
        appendLog(runId, node.id, level, message, data);
      },
    };

    try {
      const out = await def.run(ctx);
      steps[node.id] = out;
      finishNode(runId, node.id, 'succeeded', input, out, null);
    } catch (err: any) {
      finishNode(runId, node.id, 'failed', input, null, err?.message ?? String(err));
      finalStatus = 'failed';
      finalError = err?.message ?? String(err);
      // Remaining nodes stay in `pending` — visible as "skipped" in the UI.
      d.prepare(`UPDATE run_nodes SET status = 'skipped'
                  WHERE run_id = ? AND status = 'pending'`).run(runId);
      break;
    }
  }

  d.prepare(`UPDATE runs SET status = ?, error = ?, finished_at = datetime('now') WHERE id = ?`)
    .run(finalStatus, finalError, runId);

  return { runId, status: finalStatus, error: finalError };
}

// --- helpers ---

function startNode(runId: string, nodeId: string, input: any) {
  db().prepare(`UPDATE run_nodes SET status = 'running', input_json = ?, started_at = datetime('now')
                WHERE run_id = ? AND node_id = ?`)
    .run(JSON.stringify(input ?? null), runId, nodeId);
}

function finishNode(runId: string, nodeId: string, status: RunNode['status'], input: any, output: any, error: string | null) {
  db().prepare(`UPDATE run_nodes SET status = ?, input_json = COALESCE(?, input_json),
                  output_json = ?, error = ?, finished_at = datetime('now')
                WHERE run_id = ? AND node_id = ?`)
    .run(status, input != null ? JSON.stringify(input) : null,
         JSON.stringify(output ?? null), error, runId, nodeId);
}

function appendLog(runId: string, nodeId: string, level: string, message: string, data: any) {
  // Logs are appended as a list inside the node's output_json (lazy convention).
  // We don't want a separate table — the run is short-lived and the UI just renders this list.
  const row = db().prepare(`SELECT output_json FROM run_nodes WHERE run_id = ? AND node_id = ?`)
    .get(runId, nodeId) as { output_json: string } | undefined;
  if (!row) return;
  let out: any;
  try { out = JSON.parse(row.output_json); } catch { out = null; }
  if (!out || typeof out !== 'object') out = {};
  if (!Array.isArray(out._logs)) out._logs = [];
  out._logs.push({ ts: new Date().toISOString(), level, message, data: data ?? null });
  db().prepare(`UPDATE run_nodes SET output_json = ? WHERE run_id = ? AND node_id = ?`)
    .run(JSON.stringify(out), runId, nodeId);
}

/** Topo-sort. Returns null on cycle. */
function topoSort(graph: Graph): GraphNode[] | null {
  const incoming = new Map<string, number>();
  for (const n of graph.nodes) incoming.set(n.id, 0);
  for (const e of graph.edges) incoming.set(e.to, (incoming.get(e.to) ?? 0) + 1);

  // Start with all nodes that have no incoming edge (triggers usually).
  const ready: GraphNode[] = graph.nodes.filter((n) => (incoming.get(n.id) ?? 0) === 0);
  const out: GraphNode[] = [];
  while (ready.length) {
    const n = ready.shift()!;
    out.push(n);
    for (const e of graph.edges.filter((e) => e.from === n.id)) {
      const cur = (incoming.get(e.to) ?? 0) - 1;
      incoming.set(e.to, cur);
      if (cur === 0) {
        const t = graph.nodes.find((x) => x.id === e.to);
        if (t) ready.push(t);
      }
    }
  }
  if (out.length !== graph.nodes.length) return null;
  return out;
}

/**
 * Replace `{{ <expr> }}` substrings in any string value within `cfg` using
 * lodash-style dot/bracket paths against `scope`.
 *
 * Supports:
 *   {{ trigger.body.email }}
 *   {{ steps["node-id"].body.0.title }}
 *
 * Recursively walks arrays + objects. Non-string leaves are returned as-is.
 */
export function resolveTemplates(cfg: any, scope: Record<string, any>): any {
  if (cfg == null) return cfg;
  if (typeof cfg === 'string') return resolveString(cfg, scope);
  if (Array.isArray(cfg)) return cfg.map((v) => resolveTemplates(v, scope));
  if (typeof cfg === 'object') {
    const out: any = {};
    for (const [k, v] of Object.entries(cfg)) out[k] = resolveTemplates(v, scope);
    return out;
  }
  return cfg;
}

function resolveString(s: string, scope: Record<string, any>): string {
  return s.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, expr) => {
    const v = lookupPath(expr, scope);
    if (v == null) return '';
    return typeof v === 'string' ? v : JSON.stringify(v);
  });
}

function lookupPath(expr: string, scope: Record<string, any>): any {
  // Tokenize: split on '.' but keep [bracket.indices] together.
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    if (expr[i] === '.') { i++; continue; }
    if (expr[i] === '[') {
      const close = expr.indexOf(']', i);
      if (close === -1) return undefined;
      let inside = expr.slice(i + 1, close).trim();
      if ((inside.startsWith('"') && inside.endsWith('"')) || (inside.startsWith("'") && inside.endsWith("'"))) {
        inside = inside.slice(1, -1);
      }
      tokens.push(inside);
      i = close + 1;
      continue;
    }
    let j = i;
    while (j < expr.length && expr[j] !== '.' && expr[j] !== '[') j++;
    tokens.push(expr.slice(i, j));
    i = j;
  }
  let cur: any = scope;
  for (const t of tokens) {
    if (cur == null) return undefined;
    cur = cur[t];
  }
  return cur;
}
