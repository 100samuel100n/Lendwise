'use client';
import * as React from 'react';
import { api, ApiError, configureClient, setSessionExpiredHandler } from '@lending/api-client';
import { Button, Spinner } from '@lending/ui';

configureClient('CUSTOMER');
export interface Me { id: string; email: string; emailVerified: boolean; phoneVerified: boolean; country: string | null; language: string; mfaEnrolled: boolean; customerId: string; stepUpAt?: string }
const Ctx = React.createContext<{ me: Me | null; reload: () => Promise<void>; signOut: () => Promise<void> }>({ me: null, reload: async () => {}, signOut: async () => {} });
export const useMe = () => React.useContext(Ctx);

/** This app is mounted at /portal; sign-in lives on the public front door at /login (one URL for everyone). */
// keep the query string too (e.g. a guarantor invitation token) so the deep link survives sign-in
const toLogin = (expired = false) => window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}${expired ? '&expired=1' : ''}`);
/** Only these mean "you are not signed in". Anything else is a real problem that must be SHOWN, not answered with another redirect. */
const NOT_SIGNED_IN = ['UNAUTHENTICATED', 'SESSION_EXPIRED'];

export function AuthGate({ children }: { children: React.ReactNode }) {
  React.useMemo(() => configureClient('CUSTOMER'), []); // one app serves both areas: pin this area's audience before any child fetches
  const [me, setMe] = React.useState<Me | null>(null); const [ready, setReady] = React.useState(false); const [fail, setFail] = React.useState<ApiError | null>(null);
  const had = React.useRef(false);
  const load = React.useCallback(async () => {
    try { setMe(await api<Me>('/auth/me')); had.current = true; setFail(null); }
    catch (e) { setMe(null); setFail(e as ApiError); }
    finally { setReady(true); }
  }, []);
  React.useEffect(() => { load(); }, [load]);
  React.useEffect(() => { setSessionExpiredHandler(() => { if (!had.current) return; setMe(null); toLogin(true); }); return () => setSessionExpiredHandler(null); }, []);
  React.useEffect(() => {
    if (!ready || me || !fail || !NOT_SIGNED_IN.includes(fail.code)) return;
    // No valid customer session. If it is a STAFF session, this is the wrong area: send them where their role belongs.
    api<{ authenticated: boolean; audience?: string; redirectTo?: string }>('/auth/session')
      .then((s) => (s.authenticated && s.audience === 'STAFF' && s.redirectTo ? window.location.assign(s.redirectTo) : toLogin()))
      .catch(() => toLogin());
  }, [ready, me, fail]);
  const signOut = async () => { await api('/auth/logout', { method: 'POST', body: {} }).catch(() => undefined); setMe(null); window.location.assign('/'); };

  if (!ready) return <Spinner label="Checking your session" />;
  if (!me && fail && !NOT_SIGNED_IN.includes(fail.code)) {
    return (
      <div className="mx-auto mt-24 max-w-md rounded-xl bg-white p-6 shadow-card ring-1 ring-ink-100">
        <h1 className="text-lg font-semibold">We could not open your account</h1>
        <p className="mt-2 text-sm text-ink-700">{fail.message}</p>
        <p className="mt-1 text-xs text-ink-500">Code: {fail.code}{fail.requestId ? ` · Reference: ${fail.requestId}` : ''}</p>
        <div className="mt-4 flex gap-2"><Button onClick={() => { setReady(false); load(); }}>Try again</Button><Button variant="secondary" onClick={signOut}>Sign out</Button></div>
      </div>
    );
  }
  if (!me) return <Spinner label="Checking your session" />;
  return <Ctx.Provider value={{ me, reload: load, signOut }}>{children}</Ctx.Provider>;
}