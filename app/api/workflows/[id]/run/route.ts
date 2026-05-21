import { NextRequest } from 'next/server';
import { handle, bad } from '@/lib/api-helpers';
import { executeWorkflow } from '@/lib/engine';

/** Manual run: POST /api/workflows/:id/run with optional JSON body becomes the trigger payload. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return handle(async () => {
    let body: any = {};
    try { body = await req.json(); } catch { body = {}; }
    try {
      const r = await executeWorkflow({
        workflowId: params.id,
        triggerKind: 'manual',
        triggerPayload: body,
      });
      return r;
    } catch (e: any) {
      return bad(400, e.message ?? 'failed to run') as any;
    }
  });
}
