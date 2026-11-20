import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number, public fields?: { path: string; message: string }[], public extra?: Record<string, any>, public requestId?: string) { super(message); }
}

export type Audience = 'CUSTOMER' | 'STAFF';
type StepUpHandler = () => Promise<boolean>;
let stepUpHandler: StepUpHandler | null = null;
let sessionExpiredHandler: (() => void) | null = null;
export const setStepUpHandler = (h: StepUpHandler | null) => { stepUpHandler = h; };
export const setSessionExpiredHandler = (h: (() => void) | null) => { sessionExpiredHandler = h; };

const prefix = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_COOKIE_PREFIX) || '';

function cookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.split('; ').find((c) => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.split('=')[1]) : null;
}

/** Stable per-browser device identifier (hashed server-side). Used for new-device alerts and fraud signals — not a fingerprint of the person. */
export function deviceId(): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    let id = localStorage.getItem('device-id');
    if (!id) { id = crypto.randomUUID(); localStorage.setItem('device-id', id); }
    return id;
  } catch { return ''; }
}

export interface RequestOpts { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown; form?: FormData; audience?: Audience; signal?: AbortSignal; noRetry?: boolean }

let AUDIENCE_DEFAULT: Audience = 'CUSTOMER';
export const configureClient = (a: Audience) => { AUDIENCE_DEFAULT = a; };

export async function api<T = any>(path: string, opts: RequestOpts = {}): Promise<T> {
  const aud = opts.audience ?? AUDIENCE_DEFAULT;
  const headers: Record<string, string> = { Accept: 'application/json', 'x-device-id': deviceId(), ...clientHints() };
  const method = opts.method ?? (opts.body || opts.form ? 'POST' : 'GET');
  if (method !== 'GET') headers['x-csrf-token'] = cookie(`${prefix}${aud === 'STAFF' ? 'staff' : 'cust'}_csrf`) ?? '';
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.body, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)); }
  const res = await fetch(`/api/v1${path}`, { method, headers, body, credentials: 'include', signal: opts.signal, cache: 'no-store' });
  const text = await res.text();
  const json = text ? safeJson(text) : null;
  if (res.ok) return json as T;
  const e = json?.error ?? {};
  const err = new ApiError(e.code ?? 'ERROR', e.message ?? 'Request failed', res.status, e.fields, e, e.requestId);
  if (err.code === 'STEP_UP_REQUIRED' && stepUpHandler && !opts.noRetry) {
    const ok = await stepUpHandler();
    if (ok) return api<T>(path, { ...opts, noRetry: true });
  }
  if ((err.code === 'SESSION_EXPIRED' || err.code === 'UNAUTHENTICATED') && sessionExpiredHandler) sessionExpiredHandler();
  throw err;
}
const safeJson = (t: string) => { try { return JSON.parse(t); } catch { return null; } };

export interface QueryState<T> { data: T | undefined; error: ApiError | undefined; loading: boolean; reload: () => Promise<void>; set: (v: T) => void }

export function useApi<T = any>(path: string | null, deps: unknown[] = []): QueryState<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<ApiError>();
  const [loading, setLoading] = useState(!!path);
  const alive = useRef(true);
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try { const r = await api<T>(path); if (alive.current) { setData(r); setError(undefined); } }
    catch (e) { if (alive.current) setError(e as ApiError); }
    finally { if (alive.current) setLoading(false); }
  }, [path]);
  useEffect(() => { alive.current = true; load(); return () => { alive.current = false; }; }, [load, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, error, loading, reload: load, set: setData };
}

export function useMutation<A extends any[], R = any>(fn: (...a: A) => Promise<R>) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError>();
  const run = useCallback(async (...a: A): Promise<R | undefined> => {
    setLoading(true); setError(undefined);
    try { return await fn(...a); } catch (e) { setError(e as ApiError); return undefined; } finally { setLoading(false); }
  }, [fn]);
  return { run, loading, error, clear: () => setError(undefined) };
}

/** Money values arrive as integer minor units (numbers or strings). Never do arithmetic on display strings. */
const EXP: Record<string, number> = { JPY: 0, KRW: 0, ISK: 0, CLP: 0, VND: 0, BHD: 3, KWD: 3, OMR: 3, JOD: 3, TND: 3 };
export const currencyExp = (c: string) => EXP[c] ?? 2;
export function formatMoney(minor: number | string | bigint | null | undefined, currency: string, locale?: string): string {
  if (minor === null || minor === undefined || minor === '') return '—';
  const n = Number(minor) / 10 ** currencyExp(currency);
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(n);
}
export const toMinor = (major: number | string, currency: string) => Math.round(Number(major) * 10 ** currencyExp(currency));
export const fromMinor = (minor: number | string, currency: string) => Number(minor) / 10 ** currencyExp(currency);
export const fmtDate = (d?: string | Date | null, locale?: string) => (d ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(d)) : '—');
export const fmtDateTime = (d?: string | Date | null, locale?: string) => (d ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d)) : '—');

export const idempotencyKey = () => crypto.randomUUID();

/** Browser-reported timezone and language, sent with every request so the server can compare them with the IP location. */
function clientHints(): Record<string, string> {
  try { return { 'x-client-tz': Intl.DateTimeFormat().resolvedOptions().timeZone ?? '', 'x-client-lang': navigator.language ?? '' }; } catch { return {}; }
}
