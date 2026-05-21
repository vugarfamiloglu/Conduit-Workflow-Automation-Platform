import { NextResponse } from 'next/server';
import { requireUnlocked } from './auth';

export function ok<T>(data: T) { return NextResponse.json(data); }
export function bad(status: number, message: string) { return NextResponse.json({ error: message }, { status }); }

export async function handle<T>(fn: () => Promise<T> | T): Promise<NextResponse> {
  try {
    requireUnlocked();
    return ok(await fn());
  } catch (e: any) {
    if (e?.message === 'locked') return bad(401, 'locked');
    console.error('[api]', e);
    const status = typeof e?.status === 'number' ? e.status : 500;
    return bad(status, e?.message ?? 'internal error');
  }
}
