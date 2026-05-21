export class ApiError extends Error {
  status: number;
  constructor(status: number, msg: string) { super(msg); this.status = status; }
}
async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers as any) },
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) throw new ApiError(res.status, (data && (data.error || data.message)) || `request failed (${res.status})`);
  return data as T;
}
function safeJson(s: string) { try { return JSON.parse(s); } catch { return s; } }
export const api = {
  get:   <T = any>(p: string) => req<T>(p, { method: 'GET' }),
  post:  <T = any>(p: string, b?: any) => req<T>(p, { method: 'POST', body: JSON.stringify(b ?? {}) }),
  patch: <T = any>(p: string, b?: any) => req<T>(p, { method: 'PATCH', body: JSON.stringify(b ?? {}) }),
  del:   (p: string) => req<void>(p, { method: 'DELETE' }),
};
