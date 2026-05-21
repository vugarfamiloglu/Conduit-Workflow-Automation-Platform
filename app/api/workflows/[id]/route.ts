import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { handle, bad } from '@/lib/api-helpers';
import { parseRow } from '../route';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  return handle(() => {
    const r = db().prepare(`SELECT * FROM workflows WHERE id = ?`).get(params.id);
    if (!r) return bad(404, 'workflow not found') as any;
    return parseRow(r);
  });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  return handle(async () => {
    const body = await req.json();
    const fields: string[] = []; const args: any[] = [];
    if ('name' in body)        { fields.push('name = ?');        args.push(String(body.name)); }
    if ('description' in body) { fields.push('description = ?'); args.push(String(body.description)); }
    if ('enabled' in body)     { fields.push('enabled = ?');     args.push(body.enabled ? 1 : 0); }
    if ('graph' in body)       { fields.push('graph_json = ?');  args.push(JSON.stringify(body.graph)); }
    if (!fields.length) return { ok: true };
    fields.push("updated_at = datetime('now')");
    args.push(params.id);
    db().prepare(`UPDATE workflows SET ${fields.join(', ')} WHERE id = ?`).run(...args);
    return { ok: true };
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  return handle(() => {
    db().prepare(`DELETE FROM workflows WHERE id = ?`).run(params.id);
    return { ok: true };
  });
}
