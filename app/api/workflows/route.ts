import { NextRequest } from 'next/server';
import { db, uuid } from '@/lib/db';
import { handle } from '@/lib/api-helpers';

export async function GET() {
  return handle(() => {
    const rows = db().prepare(`
      SELECT w.*,
             (SELECT COUNT(*) FROM runs r WHERE r.workflow_id = w.id) AS total_runs,
             (SELECT MAX(started_at) FROM runs r WHERE r.workflow_id = w.id) AS last_run_at,
             (SELECT status FROM runs r WHERE r.workflow_id = w.id ORDER BY started_at DESC LIMIT 1) AS last_status
        FROM workflows w
       ORDER BY w.updated_at DESC
    `).all() as any[];
    return rows.map(parseRow);
  });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    const body = await req.json();
    const id = uuid();
    db().prepare(`INSERT INTO workflows(id, name, description, graph_json, enabled) VALUES(?, ?, ?, ?, 0)`)
      .run(id,
        String(body.name ?? 'Untitled workflow'),
        String(body.description ?? ''),
        JSON.stringify(body.graph ?? { nodes: [], edges: [] }));
    return { id };
  });
}

export function parseRow(r: any) {
  return {
    ...r,
    graph: JSON.parse(r.graph_json),
    graph_json: undefined,
  };
}
