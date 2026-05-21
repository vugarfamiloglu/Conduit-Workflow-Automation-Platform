'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, ChevronDown, ChevronRight } from 'lucide-react';
import clsx from 'clsx';
import { api } from '@/lib/client-api';
import { fmtDate, durationMs, fmtMs } from '@/lib/format';

interface RunDetail {
  id: string; workflow_id: string; workflow_name: string;
  status: 'queued'|'running'|'succeeded'|'failed';
  trigger_kind: string; trigger_payload: any;
  started_at: string; finished_at: string | null; error: string | null;
  graph: any;
  nodes: Array<{
    id: string; run_id: string; node_id: string; node_kind: string;
    status: 'pending'|'running'|'succeeded'|'failed'|'skipped';
    input: any; output: any; error: string | null;
    started_at: string | null; finished_at: string | null;
  }>;
}

export default function RunDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const [run, setRun] = useState<RunDetail | null>(null);

  async function load() { setRun(await api.get<RunDetail>(`/api/runs/${id}`)); }
  useEffect(() => {
    load();
    const t = setInterval(() => { if (run?.status === 'running') load(); }, 2000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, run?.status]);

  if (!run) return <main className="p-6 text-muted">Loading…</main>;

  // Sort node executions by started_at (pending ones to the bottom).
  const orderedNodes = [...run.nodes].sort((a, b) => {
    if (!a.started_at && !b.started_at) return 0;
    if (!a.started_at) return 1;
    if (!b.started_at) return -1;
    return a.started_at.localeCompare(b.started_at);
  });

  return (
    <main className="flex h-screen flex-col">
      <header className="border-b border-line bg-white px-5 py-3">
        <button onClick={() => router.back()} className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted hover:text-ink-800">
          <ArrowLeft className="h-3 w-3" /> Back
        </button>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold">{run.workflow_name}</h1>
            <div className="flex items-center gap-2 text-[12px] text-muted">
              <span className="pill-idle">{run.trigger_kind}</span>
              <span>·</span>
              <span>started {fmtDate(run.started_at)}</span>
              <span>·</span>
              <span>duration {fmtMs(durationMs(run.started_at, run.finished_at))}</span>
            </div>
          </div>
          <span className={clsx(
            run.status === 'succeeded' ? 'pill-ok' :
            run.status === 'failed'    ? 'pill-fail' :
            run.status === 'running'   ? 'pill-run' : 'pill-idle',
            'text-[12px]',
          )}>{run.status}</span>
        </div>
        {run.error && (
          <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">
            {run.error}
          </div>
        )}
      </header>

      <div className="grid flex-1 min-h-0 grid-cols-12 overflow-hidden">
        {/* Node trace */}
        <div className="col-span-7 overflow-y-auto border-r border-line p-5 space-y-3">
          <h2 className="text-sm font-semibold">Node execution trace</h2>
          {orderedNodes.map((n, i) => <NodeTrace key={n.id} idx={i + 1} n={n} />)}
        </div>

        {/* Trigger payload */}
        <aside className="col-span-5 overflow-y-auto p-5">
          <h2 className="text-sm font-semibold mb-2">Trigger payload</h2>
          <pre className="card p-3 text-[11.5px] font-mono whitespace-pre-wrap break-all">{JSON.stringify(run.trigger_payload, null, 2)}</pre>
        </aside>
      </div>
    </main>
  );
}

function NodeTrace({ idx, n }: { idx: number; n: RunDetail['nodes'][number] }) {
  const [open, setOpen] = useState(true);
  const status = n.status;
  const dur = fmtMs(durationMs(n.started_at, n.finished_at));
  return (
    <div className="card overflow-hidden">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-3 py-2 hover:bg-paper-100 text-left">
        {open ? <ChevronDown className="h-3.5 w-3.5 text-muted" /> : <ChevronRight className="h-3.5 w-3.5 text-muted" />}
        <span className="num w-6 text-muted text-[12px]">#{idx}</span>
        <span className="font-mono text-[12.5px]">{n.node_kind}</span>
        <span className="text-[11.5px] text-muted">({n.node_id})</span>
        <span className={clsx(
          'ml-auto pill text-[10px]',
          status === 'succeeded' ? 'pill-ok' :
          status === 'failed'    ? 'pill-fail' :
          status === 'running'   ? 'pill-run' :
          status === 'skipped'   ? 'pill-idle' : 'pill-idle',
        )}>{status}</span>
        <span className="num text-[11.5px] text-muted">{dur}</span>
      </button>
      {open && (
        <div className="border-t border-line p-3 space-y-2">
          {n.error && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
              {n.error}
            </div>
          )}
          <div>
            <div className="text-[10.5px] uppercase tracking-wider text-muted">Input</div>
            <pre className="rounded-md bg-paper-100 p-2 text-[11px] font-mono whitespace-pre-wrap max-h-48 overflow-auto">{JSON.stringify(n.input, null, 2)}</pre>
          </div>
          <div>
            <div className="text-[10.5px] uppercase tracking-wider text-muted">Output</div>
            <pre className="rounded-md bg-paper-100 p-2 text-[11px] font-mono whitespace-pre-wrap max-h-72 overflow-auto">{JSON.stringify(n.output, null, 2)}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
