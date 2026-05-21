import './globals.css';
import type { Metadata } from 'next';
import { startScheduler } from '@/lib/scheduler';

// Boot the scheduler once, lazily, on the first server render.
// (Next.js calls this Server Component on app boot.)
let _booted = false;
if (!_booted) {
  try { startScheduler(); } catch {}
  _booted = true;
}

export const metadata: Metadata = {
  title: 'Conduit — workflow automation',
  description: 'Visual workflow editor with AI nodes.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
