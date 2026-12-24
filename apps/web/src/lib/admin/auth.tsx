'use client';
import * as React from 'react';
import { api, ApiError, configureClient, setSessionExpiredHandler } from '@lending/api-client';
import { Button, Spinner } from '@lending/ui';

configureClient('STAFF');
export interface Me { id: string; email: string; roles: string[]; permissions: string[]; staff?: { countries: string[]; specialisms: string[]; fullName: string }; breakGlass: boolean }
const Ctx = React.createContext<{ me: Me | null; can: (p: string) => boolean; reload: () => Promise<void>; signOut: () => Promise<void> }>({ me: null, can: () => false, reload: async () => {}, signOut: async () => {} });
export const useMe = () => React.useContext(Ctx);
export const useCan = (p: string) => React.useContext(Ctx).can(p);

/** This app is mounted at /admin; sign-in lives on the public front door at /login (one URL for everyone). */
const toLogin = (expired = false) => window.location.assign(`/login${expired ? '?expired=1' : ''}`);
/** Only these mean "you are not signed in". Anything else is a real problem that must be SHOWN, not answered with another redirect. */
const NOT_SIGNED_IN = ['UNAUTHENTICATED', 'SESSION_EXPIRED'];

export function AuthGate({ children }: { children: React.ReactNode }) {
  React.useMemo(() => configureClient('STAFF'), []); // one app serves both areas: pin this area's audience before any child fetches
  const [me, setMe] = React.useState<Me | null>(null); const [ready, setReady] = React.useState(false); const [fail, setFail] = React.useState<ApiError | null>(null);
  const had = React.useRef(false); // only a session that existed and then ended counts as "expired"; the very first check just routes
  const load = React.useCallback(async () => {
    try { setMe(await api<Me>('/admin/auth/me')); had.current = true; setFail(null); }
    catch (e) { setMe(null); setFail(e as ApiError); }
    finally { setReady(true); }
  }, []);
  React.useEffect(() => { load(); }, [load]);
  React.useEffect(() => { setSessionExpiredHandler(() => { if (!had.current) return; setMe(null); toLogin(true); }); return () => setSessionExpiredHandler(null); }, []);
  React.useEffect(() => {
    if (!ready || me || !fail || !NOT_SIGNED_IN.includes(fail.code)) return;
    // No valid staff session. If it is a CUSTOMER session this is the wrong area: send them to their own portal; otherwise sign in.
    api<{ authenticated: boolean; audience?: string; redirectTo?: string }>('/auth/session')
      .then((s) => (s.authenticated && s.audience === 'CUSTOMER' && s.redirectTo ? window.location.assign(s.redirectTo) : toLogin()))
      .catch(() => toLogin());
  }, [ready, me, fail]);
  const can = React.useCallback((p: string) => !!me?.permissions.includes(p), [me]);
  const signOut = async () => { await api('/admin/auth/logout', { body: {} }).catch(() => undefined); setMe(null); window.location.assign('/'); };

  if (!ready) return <Spinner label="Checking your session" />;
  if (!me && fail && !NOT_SIGNED_IN.includes(fail.code)) {
    // Signed in, but the account cannot use the console (or the API is unreachable). Show why instead of bouncing to /login forever.
    return (
      <div className="mx-auto mt-24 max-w-md rounded-xl bg-white p-6 shadow-card ring-1 ring-ink-100">
        <h1 className="text-lg font-semibold">We could not open the staff console</h1>
        <p className="mt-2 text-sm text-ink-700">{fail.message}</p>
        <p className="mt-1 text-xs text-ink-500">Code: {fail.code}{fail.requestId ? ` · Reference: ${fail.requestId}` : ''}</p>
        <div className="mt-4 flex gap-2"><Button onClick={() => { setReady(false); load(); }}>Try again</Button><Button variant="secondary" onClick={signOut}>Sign out</Button></div>
      </div>
    );
  }
  if (!me) return <Spinner label="Checking your session" />;
  return <Ctx.Provider value={{ me, can, reload: load, signOut }}>{children}</Ctx.Provider>;
}