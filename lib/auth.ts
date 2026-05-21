import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getSetting, setSetting } from './db';

const COOKIE = 'conduit_session';
const TTL_DAYS = 14;

function sign(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}
function secret(): string {
  return process.env.SESSION_SECRET || 'dev-only-do-not-use';
}

export function isPasscodeSet(): boolean { return !!getSetting('passcode_hash'); }

export function setPasscode(passcode: string) {
  if (passcode.length < 4) throw new Error('passcode must be at least 4 chars');
  const salt = crypto.randomBytes(12).toString('base64url');
  const hash = crypto.scryptSync(passcode, salt, 32).toString('base64url');
  setSetting('passcode_hash', `${salt}:${hash}`);
}

export function verifyPasscode(passcode: string): boolean {
  const stored = getSetting('passcode_hash');
  if (!stored) return false;
  const [salt, expected] = stored.split(':');
  const actual = crypto.scryptSync(passcode, salt, 32).toString('base64url');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
}

function cookieValue(): string {
  const exp = Date.now() + TTL_DAYS * 86400_000;
  return `${exp}.${sign(String(exp), secret())}`;
}

/** Lessons from Ledgerly: set cookies directly on the response object —
 *  next/headers cookies().set() in route handlers is unreliable in 14.x. */
export function issueCookieOn(res: NextResponse): NextResponse {
  res.cookies.set({
    name: COOKIE, value: cookieValue(),
    httpOnly: true, sameSite: 'lax', path: '/',
    maxAge: TTL_DAYS * 86400,
  });
  return res;
}
export function clearCookieOn(res: NextResponse): NextResponse {
  res.cookies.set({ name: COOKIE, value: '', httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
  return res;
}

export function isUnlocked(): boolean {
  const raw = cookies().get(COOKIE)?.value;
  if (!raw) return false;
  const [payload, sig] = raw.split('.');
  if (!payload || !sig) return false;
  if (sign(payload, secret()) !== sig) return false;
  return Number(payload) > Date.now();
}

export function requireUnlocked() {
  if (!isUnlocked()) {
    const e: any = new Error('locked'); e.status = 401; throw e;
  }
}
