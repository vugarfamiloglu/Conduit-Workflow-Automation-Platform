import { redirect } from 'next/navigation';
import { isUnlocked } from '@/lib/auth';

export default function Index() {
  redirect(isUnlocked() ? '/workflows' : '/lock');
}
