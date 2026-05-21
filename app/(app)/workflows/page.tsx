'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Play, Power, PowerOff } from 'lucide-react';
import clsx from 'clsx';
import { api } from '@/lib/client-api';
import { timeAgo } from '@/lib/format';
import Modal from '@/components/Modal';
import ConfirmModal from '@/components/ConfirmModal';

interface Row {
  id: string; name: string; description: string; enabled: 0 | 1;
  total_runs: number; last_run_at: string | null; last_status: string | null;
  created_at: string; updated_at: string;
}

export default function WorkflowsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Row | null>(null);

  async function load() { setRows(await api.get<Row[]>('/api/workflows')); }
  useEffect(() => { load(); }, []);

  return (
    <main className="p-6">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Workflows</h1>
          <p className="text-[12.5px] text-muted">Build automations with triggers, actions, transforms, and AI steps.</p>
        </div>
        <button onClick={() => setCreating(true)} className="btn-primary"><Plus className="h-3.5 w-3.5" /> New workflow</button>
      </header>

      <div className="card overflow-hidden">
        <table className="data-table">
          <thead><tr>
            <th>Name</th><th className="w-24 text-center">Status</th><th>Last run</th><th>Updated</th><th className="text-right">Total runs</th><th className="w-32" />
          </tr></thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="px-3 py-10 text-center text-[12.5px] text-muted">No workflows yet. Create one to get started.</td></tr>
            ) : rows.map((w) => (
              <tr key={w.id} className="cursor-pointer" onClick={() => router.push(`/workflows/${w.id}`)}>
                <td>
                  <div className="font-medium">{w.name}</div>
                  {w.description && <div className="text-[11.5px] text-muted truncate max-w-md">{w.description}</div>}
                </td>
                <td className="text-center">
                  <span className={w.enabled ? 'pill-ok' : 'pill-idle'}>{w.enabled ? 'enabled' : 'disabled'}</span>
                </td>
                <td>
                  {w.last_run_at ? (
                    <div className="flex items-center gap-2 text-[12px]">
                      <span className={w.last_status === 'succeeded' ? 'pill-ok' : w.last_status === 'failed' ? 'pill-fail' : 'pill-run'}>{w.last_status}</span>
                      <span className="text-muted">{timeAgo(w.last_run_at)}</span>
                    </div>
                  ) : <span className="text-muted text-[12px]">never</span>}
                </td>
                <td className="text-[12px] text-muted">{timeAgo(w.updated_at)}</td>
                <td className="text-right num text-[12.5px]">{w.total_runs}</td>
                <td className="text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-end gap-1">
                    <button onClick={() => runOnce(w)} title="Run once" className="btn-ghost btn-xs"><Play className="h-3 w-3" /></button>
                    <button onClick={() => toggle(w)} title={w.enabled ? 'Disable' : 'Enable'} className="btn-ghost btn-xs">
                      {w.enabled ? <PowerOff className="h-3 w-3" /> : <Power className="h-3 w-3" />}
                    </button>
                    <button onClick={() => setConfirmDelete(w)} title="Delete" className="btn-ghost btn-xs text-danger"><Trash2 className="h-3 w-3" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creating && <NewWorkflow onClose={() => setCreating(false)} onCreated={(id) => { setCreating(false); router.push(`/workflows/${id}`); }} />}

      <ConfirmModal
        open={confirmDelete !== null}
        title="Delete workflow"
        destructive
        message={confirmDelete && <>Delete <b>{confirmDelete.name}</b> and all of its run history? This can&apos;t be undone.</>}
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => { if (!confirmDelete) return; await api.del(`/api/workflows/${confirmDelete.id}`); setConfirmDelete(null); load(); }}
      />
    </main>
  );

  async function runOnce(w: Row) {
    try { const r = await api.post<{ runId: string }>(`/api/workflows/${w.id}/run`); router.push(`/runs/${r.runId}`); }
    catch (e: any) { alert(e.message); }
  }
  async function toggle(w: Row) { await api.patch(`/api/workflows/${w.id}`, { enabled: !w.enabled }); load(); }
}

function NewWorkflow({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal open onClose={onClose} title="New workflow">
      <form onSubmit={async (e) => {
        e.preventDefault();
        try { const r = await api.post<{ id: string }>('/api/workflows', { name, description }); onCreated(r.id); }
        catch (e: any) { setError(e.message); }
      }} className="space-y-3">
        <div>
          <label className="label">Name</label>
          <input required className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="New order → Slack" />
        </div>
        <div>
          <label className="label">Description (optional)</label>
          <textarea rows={2} className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">{error}</div>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary">Create</button>
        </div>
      </form>
    </Modal>
  );
}
