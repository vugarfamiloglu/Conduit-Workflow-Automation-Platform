'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { ListTree, Activity, Webhook, Settings, LogOut, Workflow } from 'lucide-react';
import clsx from 'clsx';
import { api } from '@/lib/client-api';
import ConfirmModal from './ConfirmModal';

const NAV = [
  { href: '/workflows', label: 'Workflows', icon: ListTree },
  { href: '/runs',      label: 'Runs',      icon: Activity },
  { href: '/webhooks',  label: 'Webhooks',  icon: Webhook },
  { href: '/settings',  label: 'Settings',  icon: Settings },
] as const;

export default function Sidebar() {
  const path = usePathname();
  const router = useRouter();
  const [confirmLock, setConfirmLock] = useState(false);

  return (
    <>
      <aside className="sticky top-0 z-30 flex h-screen w-56 shrink-0 flex-col border-r border-line bg-white">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3.5">
          <div className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600 text-white shadow-glow">
            <Workflow className="h-4 w-4" />
          </div>
          <div>
            <div className="font-semibold leading-tight">Conduit</div>
            <div className="text-[11px] text-muted">workflow automation</div>
          </div>
        </div>

        <nav className="flex-1 p-2 space-y-1">
          {NAV.map((n) => {
            const Icon = n.icon;
            const active = path === n.href || (path?.startsWith(n.href + '/') ?? false);
            return (
              <Link key={n.href} href={n.href}
                className={clsx(
                  'flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] transition-colors',
                  active ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-ink-700 hover:bg-paper-100',
                )}>
                <Icon className="h-3.5 w-3.5" /> {n.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-line p-3">
          <button onClick={() => setConfirmLock(true)} className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-[12.5px] text-muted hover:bg-paper-100 hover:text-danger">
            <LogOut className="h-3.5 w-3.5" /> Lock
          </button>
        </div>
      </aside>

      <ConfirmModal
        open={confirmLock}
        title="Lock workspace"
        message="Lock and require passcode again? Any running workflows continue uninterrupted."
        confirmLabel="Lock"
        destructive
        onCancel={() => setConfirmLock(false)}
        onConfirm={async () => { await api.del('/api/auth').catch(() => {}); setConfirmLock(false); router.replace('/lock'); }}
      />
    </>
  );
}
