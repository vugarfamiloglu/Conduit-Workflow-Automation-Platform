'use client';
import { useEffect, useState } from 'react';
import { Copy, RefreshCw, Webhook } from 'lucide-react';
import { api } from '@/lib/client-api';
import { fmtDate } from '@/lib/format';

interface Workflow { id: string; name: string; enabled: 0 | 1; graph: { nodes: any[]; edges: any[] } }
interface LogRow { id: string; workflow_id: string; token: string; headers: Record<string,string>; body: string; created_at: string }

export default function WebhooksPage() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [selectedToken, setSelectedToken] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  async function load() {
    setWorkflows(await api.get<Workflow[]>('/api/workflows'));
    const params = selectedToken ? `?token=${encodeURIComponent(selectedToken)}` : '';
    setLogs(await api.get<LogRow[]>('/api/webhook-log' + params));
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [selectedToken]);

  // Pull all webhook tokens out of workflow graphs.
  const tokens = workflows.flatMap((w) =>
    (w.graph?.nodes ?? []).filter((n) => n.kind === 'trigger_webhook' && n.config?.token).map((n) => ({
      workflow: w, token: n.config.token as string, node_name: n.name as string,
    })),
  );

  function copy(s: string) {
    navigator.clipboard.writeText(s); setFlash('Copied'); setTimeout(() => setFlash(null), 1500);
  }

  const base = typeof window === 'undefined' ? '' : window.location.origin;

  return (
    <main className="p-6 space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2"><Webhook className="h-4 w-4 text-indigo-600" /> Webhooks</h1>
          <p className="text-[12.5px] text-muted">URLs that trigger your workflows. Use them in Stripe, GitHub, Zapier, IFTTT, anywhere that calls a URL.</p>
        </div>
        <button onClick={load} className="btn-secondary"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
      </header>

      <section className="card overflow-hidden">
        <div className="border-b border-line px-4 py-2.5 text-[10.5px] uppercase tracking-wider text-muted">Active webhook URLs</div>
        {tokens.length === 0 ? (
          <div className="p-6 text-center text-[12.5px] text-muted">
            No webhook triggers yet. Add a <strong>Webhook</strong> trigger to a workflow, set a token, save.
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {tokens.map(({ workflow, token, node_name }) => {
              const url = `${base}/api/webhooks/${token}`;
              const selected = selectedToken === token;
              return (
                <li key={`${workflow.id}-${token}`}
                  onClick={() => setSelectedToken(selected ? null : token)}
                  className={`cursor-pointer px-4 py-3 hover:bg-paper-100 ${selected ? 'bg-indigo-50/40' : ''}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium">{workflow.name} → {node_name}</div>
                      <div className="mt-1 inline-flex items-center gap-2">
                        <code className="font-mono text-[12px] text-indigo-700 truncate max-w-[480px]">{url}</code>
                        <button onClick={(e) => { e.stopPropagation(); copy(url); }} className="btn-ghost btn-xs"><Copy className="h-3 w-3" /></button>
                      </div>
                    </div>
                    <span className={workflow.enabled ? 'pill-ok' : 'pill-idle'}>{workflow.enabled ? 'enabled' : 'disabled'}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <div className="text-[10.5px] uppercase tracking-wider text-muted">Recent calls {selectedToken && <>· filtered to <code className="text-ink-700">{selectedToken}</code></>}</div>
          {flash && <span className="text-[11.5px] text-indigo-700">{flash}</span>}
        </div>
        {logs.length === 0 ? (
          <div className="p-6 text-center text-[12.5px] text-muted">No webhook calls received yet.</div>
        ) : (
          <ul className="divide-y divide-line">
            {logs.map((l) => (
              <li key={l.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3 text-[11.5px] text-muted">
                  <code className="font-mono text-indigo-700">{l.token}</code>
                  <span>{fmtDate(l.created_at)}</span>
                </div>
                <pre className="mt-1 rounded-md bg-paper-100 p-2 text-[11px] font-mono whitespace-pre-wrap break-all max-h-40 overflow-auto">{l.body || '(empty body)'}</pre>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
