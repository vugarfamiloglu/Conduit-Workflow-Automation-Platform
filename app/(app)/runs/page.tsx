'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import clsx from 'clsx';
import { api } from '@/lib/client-api';
import { fmtDate, durationMs, fmtMs, timeAgo } from '@/lib/format';

interface Row {
  id: string; workflow_id: string; workflow_name: string;
  status: 'queued'|'running'|'succeeded'|'failed';
  trigger_kind: string; started_at: string; finished_at: string | null; error: string | null;
}

export default function RunsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);

  async function load() { setRows(await api.get<Row[]>('/api/runs')); }
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, []);

  return (
    <main className="p-6">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Runs</h1>
          <p className="text-[12.5px] text-muted">Most recent 200 executions. Refreshes every 5 seconds.</p>
        </div>
        <button onClick={load} className="btn-secondary"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
      </header>

      <div className="card overflow-hidden">
        <table className="data-table">
          <thead><tr>
            <th>Workflow</th><th className="w-24">Status</th><th>Trigger</th><th>Started</th><th>Duration</th><th>Error</th>
          </tr></thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="px-3 py-10 text-center text-[12.5px] text-muted">No runs yet. Hit Test run on a workflow.</td></tr>
            ) : rows.map((r) => (
              <tr key={r.id} onClick={() => router.push(`/runs/${r.id}`)} className="cursor-pointer">
                <td className="font-medium">{r.workflow_name}</td>
                <td>
                  <span className={clsx(
                    r.status === 'succeeded' ? 'pill-ok' :
                    r.status === 'failed'    ? 'pill-fail' :
                    r.status === 'running'   ? 'pill-run' : 'pill-idle',
                  )}>{r.status}</span>
                </td>
                <td><span className="pill-idle">{r.trigger_kind}</span></td>
                <td className="text-[12px] text-muted" title={fmtDate(r.started_at)}>{timeAgo(r.started_at)}</td>
                <td className="num text-[12px] text-muted">{fmtMs(durationMs(r.started_at, r.finished_at))}</td>
                <td className="text-[12px] text-rose-700 truncate max-w-xs">{r.error ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
