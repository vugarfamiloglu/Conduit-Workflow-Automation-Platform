import { NextRequest, NextResponse } from 'next/server';
import { clearCookieOn, isPasscodeSet, issueCookieOn, setPasscode, verifyPasscode } from '@/lib/auth';

export async function GET() {
  return NextResponse.json({ passcode_set: isPasscodeSet() });
}
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const passcode = String(body.passcode ?? '');
  if (passcode.length < 4) return NextResponse.json({ error: 'passcode must be at least 4 chars' }, { status: 400 });
  if (!isPasscodeSet()) {
    setPasscode(passcode);
    return issueCookieOn(NextResponse.json({ status: 'set', first_boot: true }));
  }
  if (!verifyPasscode(passcode)) return NextResponse.json({ error: 'wrong passcode' }, { status: 401 });
  return issueCookieOn(NextResponse.json({ status: 'unlocked' }));
}
export async function DELETE() {
  return clearCookieOn(NextResponse.json({ status: 'locked' }));
}
