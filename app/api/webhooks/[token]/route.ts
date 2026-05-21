import { NextRequest, NextResponse } from 'next/server';
import { db, uuid } from '@/lib/db';
import { executeWorkflow } from '@/lib/engine';
import type { Graph } from '@/lib/types';

/**
 * Public webhook receiver. Anyone with the URL can POST.
 *
 * Looks up the workflow whose graph contains a `trigger_webhook` node with
 * the given token, logs the payload, and kicks off an execution.
 *
 * Response is intentionally minimal — `{ run_id }` — so source systems
 * (Stripe, GitHub, Zapier, IFTTT, etc.) get a quick 200 ack.
 */
export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  const d = db();
  const headers = Object.fromEntries(req.headers.entries());
  let body: any = null;
  const text = await req.text();
  if (text) { try { body = JSON.parse(text); } catch { body = text; } }

  // Find the workflow with a trigger_webhook node holding this token.
  const rows = d.prepare(`SELECT id, graph_json, enabled FROM workflows`).all() as any[];
  let workflowId: string | null = null;
  for (const r of rows) {
    if (!r.enabled) continue;
    try {
      const g: Graph = JSON.parse(r.graph_json);
      if (g.nodes.some((n) => n.kind === 'trigger_webhook' && n.config?.token === params.token)) {
        workflowId = r.id;
        break;
      }
    } catch {}
  }
  if (!workflowId) {
    return NextResponse.json({ error: 'no workflow configured for this webhook' }, { status: 404 });
  }

  // Log the call (capped at 50 per token).
  d.prepare(`INSERT INTO webhook_log(id, workflow_id, token, headers_json, body)
             VALUES(?, ?, ?, ?, ?)`)
    .run(uuid(), workflowId, params.token, JSON.stringify(headers), text ?? '');
  d.prepare(`DELETE FROM webhook_log WHERE token = ? AND id NOT IN (
               SELECT id FROM webhook_log WHERE token = ? ORDER BY created_at DESC LIMIT 50
             )`).run(params.token, params.token);

  // Kick off the execution. Awaiting here is fine — workflows are short.
  // For long-running ones we'd fork a background task and return early.
  try {
    const r = await executeWorkflow({
      workflowId,
      triggerKind: 'webhook',
      triggerPayload: { headers, body },
    });
    return NextResponse.json({ run_id: r.runId, status: r.status });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'execution failed' }, { status: 500 });
  }
}

/** GET returns the recent webhook log for the tester UI. Behind auth via /api/webhooks/:token/log instead — this public route is POST-only. */
export async function GET() {
  return NextResponse.json({ error: 'webhook endpoint accepts POST only' }, { status: 405 });
}
