import { format, formatDistanceToNow, parseISO } from 'date-fns';
export function timeAgo(d?: string | null) { if (!d) return '—'; try { return formatDistanceToNow(parseISO(d), { addSuffix: true }); } catch { return '—'; } }
export function fmtDate(d?: string | null, p = 'MMM d, HH:mm:ss') { if (!d) return '—'; try { return format(parseISO(d), p); } catch { return '—'; } }
export function durationMs(start?: string | null, end?: string | null) {
  if (!start || !end) return null;
  try { return +parseISO(end) - +parseISO(start); } catch { return null; }
}
export function fmtMs(ms: number | null | undefined) {
  if (ms == null) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60_000)}m ${Math.floor((ms % 60_000) / 1000)}s`;
}
