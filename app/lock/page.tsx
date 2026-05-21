'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, Workflow } from 'lucide-react';
import { api } from '@/lib/client-api';

export default function LockPage() {
  const router = useRouter();
  const [passcodeSet, setPasscodeSet] = useState<boolean | null>(null);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get<{ passcode_set: boolean }>('/api/auth').then((r) => setPasscodeSet(r.passcode_set));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    if (passcodeSet === false && pin !== confirmPin) { setError('passcodes do not match'); return; }
    setBusy(true);
    try { await api.post('/api/auth', { passcode: pin }); router.replace('/workflows'); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center canvas-bg px-4">
      <div className="w-full max-w-sm card p-6 space-y-5">
        <div className="flex items-center gap-2">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-glow">
            {passcodeSet === false ? <KeyRound className="h-5 w-5" /> : <Workflow className="h-5 w-5" />}
          </div>
          <div>
            <h1 className="text-lg font-semibold">Conduit</h1>
            <p className="text-xs text-muted">{passcodeSet === false ? 'Set a passcode to protect your workflows' : 'Enter your passcode'}</p>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="label">Passcode</label>
            <input type="password" required minLength={4} autoFocus value={pin} onChange={(e) => setPin(e.target.value)} className="input" />
          </div>
          {passcodeSet === false && (
            <div>
              <label className="label">Confirm passcode</label>
              <input type="password" required minLength={4} value={confirmPin} onChange={(e) => setConfirmPin(e.target.value)} className="input" />
            </div>
          )}
          {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">{error}</div>}
          <button type="submit" disabled={busy || passcodeSet === null} className="btn-primary w-full">
            {busy ? 'Unlocking…' : (passcodeSet === false ? 'Set passcode' : 'Unlock')}
          </button>
        </form>
      </div>
    </main>
  );
}
