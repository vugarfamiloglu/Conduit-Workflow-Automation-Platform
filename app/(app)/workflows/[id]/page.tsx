'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Play, Save, Power } from 'lucide-react';
import { api } from '@/lib/client-api';
import Editor from '@/components/editor/Editor';

interface Workflow {
  id: string; name: string; description: string; enabled: 0 | 1;
  graph: { nodes: any[]; edges: any[] };
}

export default function WorkflowEditorPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const [wf, setWf] = useState<Workflow | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => { api.get<Workflow>(`/api/workflows/${id}`).then(setWf); }, [id]);

  if (!wf) return <main className="p-6 text-muted">Loading…</main>;

  async function save() {
    if (!wf) return;
    setSaving(true);
    try { await api.patch(`/api/workflows/${wf.id}`, { name: wf.name, graph: wf.graph }); setDirty(false); setFlash('Saved.'); setTimeout(() => setFlash(null), 2000); }
    catch (e: any) { setFlash(e.message); }
    finally { setSaving(false); }
  }
  async function runOnce() {
    if (!wf) return;
    if (dirty) { await save(); }
    setRunning(true);
    try { const r = await api.post<{ runId: string }>(`/api/workflows/${wf.id}/run`); router.push(`/runs/${r.runId}`); }
    catch (e: any) { setFlash(e.message); }
    finally { setRunning(false); }
  }
  async function toggleEnabled() {
    if (!wf) return;
    await api.patch(`/api/workflows/${wf.id}`, { enabled: !wf.enabled });
    setWf({ ...wf, enabled: wf.enabled ? 0 : 1 });
  }

  return (
    <main className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-line bg-white px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/workflows')} className="btn-ghost btn-xs"><ArrowLeft className="h-3.5 w-3.5" /></button>
          <input
            value={wf.name}
            onChange={(e) => { setWf({ ...wf, name: e.target.value }); setDirty(true); }}
            className="font-semibold text-lg bg-transparent border-0 focus:outline-none focus:ring-0 px-2 py-1 hover:bg-paper-100 rounded"
          />
          <span className={wf.enabled ? 'pill-ok' : 'pill-idle'}>{wf.enabled ? 'enabled' : 'disabled'}</span>
          {flash && <span className="text-[12px] text-indigo-700">{flash}</span>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={toggleEnabled} className="btn-secondary"><Power className="h-3.5 w-3.5" /> {wf.enabled ? 'Disable' : 'Enable'}</button>
          <button onClick={save} disabled={!dirty || saving} className="btn-secondary"><Save className="h-3.5 w-3.5" /> {saving ? 'Saving…' : (dirty ? 'Save' : 'Saved')}</button>
          <button onClick={runOnce} disabled={running} className="btn-primary"><Play className="h-3.5 w-3.5" /> {running ? 'Running…' : 'Test run'}</button>
        </div>
      </header>

      <div className="flex-1 min-h-0">
        <Editor
          graph={wf.graph}
          onChange={(g) => { setWf({ ...wf, graph: g }); setDirty(true); }}
        />
      </div>
    </main>
  );
}
