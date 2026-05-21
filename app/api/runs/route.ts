import { db } from '@/lib/db';
import { handle } from '@/lib/api-helpers';

export async function GET() {
  return handle(() => {
    return db().prepare(`
      SELECT r.*, w.name AS workflow_name
        FROM runs r LEFT JOIN workflows w ON w.id = r.workflow_id
       ORDER BY r.started_at DESC
       LIMIT 200
    `).all();
  });
}
