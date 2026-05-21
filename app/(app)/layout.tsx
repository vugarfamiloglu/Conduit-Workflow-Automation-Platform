import { redirect } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { isUnlocked } from '@/lib/auth';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isUnlocked()) redirect('/lock');
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
