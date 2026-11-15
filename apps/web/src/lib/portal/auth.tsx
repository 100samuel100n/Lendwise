'use client';
import * as React from 'react';
import { usePathname } from 'next/navigation';
import { api, configureClient, setSessionExpiredHandler } from '@lending/api-client';
import { Spinner } from '@lending/ui';

configureClient('CUSTOMER');
export interface Me { id: string; email: string; emailVerified: boolean; phoneVerified: boolean; country: string | null; language: string; mfaEnrolled: boolean; customerId: string; stepUpAt?: string }
const Ctx = React.createContext<{ me: Me | null; reload: () => Promise<void>; signOut: () => Promise<void> }>({ me: null, reload: async () => {}, signOut: async () => {} });
export const useMe = () => React.useContext(Ctx);

/** This app is mounted at /portal; sign-in lives on the public front door at /login (one URL for everyone). */
// keep the query string too (e.g. a guarantor invitation token) so the deep link survives sign-in
const toLogin = (_path: string, expired = false) => window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}${expired ? '&expired=1' : ''}`);

export function AuthGate({ children }: { children: React.ReactNode }) {
  React.useMemo(() => configureClient('CUSTOMER'), []); // one app now serves both areas: pin this area's audience before any child fetches
  const [me, setMe] = React.useState<Me | null>(null);
  const [ready, setReady] = React.useState(false);
  const path = usePathname();
  const had = React.useRef(false); // only a session that existed and then ended counts as "expired"; the very first check just routes
  const load = React.useCallback(async () => { try { setMe(await api<Me>('/auth/me')); had.current = true; } catch { setMe(null); } finally { setReady(true); } }, []);
  React.useEffect(() => { load(); }, [load]);
  React.useEffect(() => { setSessionExpiredHandler(() => { if (!had.current) return; setMe(null); toLogin(path, true); }); return () => setSessionExpiredHandler(null); }, [path]);
  React.useEffect(() => {
    if (!ready || me) return;
    // Not a customer session. If it is a STAFF session, this is the wrong area for them: send them where their role belongs.
    api<{ authenticated: boolean; audience?: string; redirectTo?: string }>('/auth/session')
      .then((s) => (s.authenticated && s.audience === 'STAFF' && s.redirectTo ? window.location.assign(s.redirectTo) : toLogin(path)))
      .catch(() => toLogin(path));
  }, [ready, me, path]);
  const signOut = async () => { await api('/auth/logout', { method: 'POST', body: {} }).catch(() => undefined); setMe(null); window.location.assign('/'); };
  if (!ready || !me) return <Spinner label="Checking your session" />;
  return <Ctx.Provider value={{ me, reload: load, signOut }}>{children}</Ctx.Provider>;
}
