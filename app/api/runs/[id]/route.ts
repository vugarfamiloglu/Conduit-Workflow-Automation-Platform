import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { handle, bad } from '@/lib/api-helpers';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  return handle(() => {
    const run = db().prepare(`
      SELECT r.*, w.name AS workflow_name, w.graph_json
        FROM runs r LEFT JOIN workflows w ON w.id = r.workflow_id
       WHERE r.id = ?
    `).get(params.id) as any;
    if (!run) return bad(404, 'run not found') as any;
    const nodes = db().prepare(`SELECT * FROM run_nodes WHERE run_id = ?`).all(params.id) as any[];
    return {
      ...run,
      trigger_payload: safeJson(run.trigger_payload),
      graph: safeJson(run.graph_json),
      nodes: nodes.map((n) => ({
        ...n,
        input:  safeJson(n.input_json),
        output: safeJson(n.output_json),
      })),
    };
  });
}

function safeJson(s: any) { try { return JSON.parse(String(s)); } catch { return s; } }
