/**
 * Cron-style scheduler for `trigger_schedule` nodes.
 *
 * Lifecycle:
 *   - On first call to `startScheduler()` (from app/layout.tsx Server Component),
 *     we scan all enabled workflows and register a node-cron job per
 *     schedule trigger.
 *   - We re-scan every 30s so newly-added schedules are picked up. Removed
 *     or disabled ones get their job .stop()'d.
 *   - Each job fires `executeWorkflow` with kind='schedule'.
 *
 * Caveats:
 *   - Single-process. If you run Next on multiple instances, the cron will
 *     fire from each one — wrap in a leader election if that matters.
 *   - Crons live in process memory; restarting Next reloads them from DB.
 */
import cron from 'node-cron';
import { db } from './db';
import { executeWorkflow } from './engine';
import type { Graph } from './types';

interface Tracked {
  workflowId: string;
  nodeId: string;
  expr: string;
  task: cron.ScheduledTask;
}

const tracked = new Map<string, Tracked>(); // key = `${workflowId}:${nodeId}`
let scanTimer: NodeJS.Timeout | null = null;

export function startScheduler() {
  if (scanTimer) return; // already running
  rescan();
  scanTimer = setInterval(rescan, 30_000);
  scanTimer.unref?.();
  console.log('[scheduler] started');
}

function rescan() {
  let wfRows: any[];
  try {
    wfRows = db().prepare(`SELECT id, graph_json FROM workflows WHERE enabled = 1`).all() as any[];
  } catch {
    // DB might not be initialised on the very first call — skip silently.
    return;
  }

  const seen = new Set<string>();
  for (const r of wfRows) {
    let g: Graph;
    try { g = JSON.parse(r.graph_json); } catch { continue; }
    for (const n of g.nodes) {
      if (n.kind !== 'trigger_schedule') continue;
      const expr = String(n.config?.cron ?? '').trim();
      if (!expr || !cron.validate(expr)) continue;
      const key = `${r.id}:${n.id}`;
      seen.add(key);

      const existing = tracked.get(key);
      if (existing) {
        if (existing.expr === expr) continue;     // unchanged
        existing.task.stop(); tracked.delete(key); // expr changed → reregister
      }

      const task = cron.schedule(expr, () => {
        executeWorkflow({
          workflowId: r.id,
          triggerKind: 'schedule',
          triggerPayload: { fired_at: new Date().toISOString(), cron: expr },
        }).catch((err) => console.error('[scheduler] run failed', err));
      });
      tracked.set(key, { workflowId: r.id, nodeId: n.id, expr, task });
      console.log(`[scheduler] registered ${key} → "${expr}"`);
    }
  }

  // Garbage-collect crons whose workflows have been disabled or whose node
  // has been removed.
  for (const [key, t] of tracked) {
    if (!seen.has(key)) {
      t.task.stop();
      tracked.delete(key);
      console.log(`[scheduler] unregistered ${key}`);
    }
  }
}
