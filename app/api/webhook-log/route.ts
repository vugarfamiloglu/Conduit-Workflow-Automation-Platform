import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { handle } from '@/lib/api-helpers';

/** Admin-only: list recent webhook calls. Filterable by token. */
export async function GET(req: NextRequest) {
  return handle(() => {
    const url = new URL(req.url);
    const token = url.searchParams.get('token');
    const sql = token
      ? `SELECT * FROM webhook_log WHERE token = ? ORDER BY created_at DESC LIMIT 50`
      : `SELECT * FROM webhook_log ORDER BY created_at DESC LIMIT 50`;
    const rows = token ? db().prepare(sql).all(token) : db().prepare(sql).all();
    return (rows as any[]).map((r) => ({
      ...r,
      headers: safeJson(r.headers_json),
      headers_json: undefined,
    }));
  });
}
function safeJson(s: any) { try { return JSON.parse(String(s)); } catch { return {}; } }
