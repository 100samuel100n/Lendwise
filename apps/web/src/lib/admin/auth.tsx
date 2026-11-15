'use client';
import * as React from 'react';
import { api, configureClient, setSessionExpiredHandler } from '@lending/api-client';
import { Spinner } from '@lending/ui';

configureClient('STAFF');
export interface Me { id: string; email: string; roles: string[]; permissions: string[]; staff?: { countries: string[]; specialisms: string[]; fullName: string }; breakGlass: boolean }
const Ctx = React.createContext<{ me: Me | null; can: (p: string) => boolean; reload: () => Promise<void>; signOut: () => Promise<void> }>({ me: null, can: () => false, reload: async () => {}, signOut: async () => {} });
export const useMe = () => React.useContext(Ctx);
export const useCan = (p: string) => React.useContext(Ctx).can(p);

/** This app is mounted at /admin; sign-in lives on the public front door at /login (one URL for everyone). */
const toLogin = (expired = false) => window.location.assign(`/login${expired ? '?expired=1' : ''}`);

export function AuthGate({ children }: { children: React.ReactNode }) {
  React.useMemo(() => configureClient('STAFF'), []); // one app now serves both areas: pin this area's audience before any child fetches
  const [me, setMe] = React.useState<Me | null>(null); const [ready, setReady] = React.useState(false);
  const had = React.useRef(false); // only a session that existed and then ended counts as "expired"; the very first check just routes
  const load = React.useCallback(async () => { try { setMe(await api<Me>('/admin/auth/me')); had.current = true; } catch { setMe(null); } finally { setReady(true); } }, []);
  React.useEffect(() => { load(); }, [load]);
  React.useEffect(() => { setSessionExpiredHandler(() => { if (!had.current) return; setMe(null); toLogin(true); }); return () => setSessionExpiredHandler(null); }, []);
  React.useEffect(() => {
    if (!ready || me) return;
    // Not a staff session. If it is a CUSTOMER session this is the wrong area: send them to their own portal.
    api<{ authenticated: boolean; audience?: string; redirectTo?: string }>('/auth/session')
      .then((s) => (s.authenticated && s.audience === 'CUSTOMER' && s.redirectTo ? window.location.assign(s.redirectTo) : toLogin()))
      .catch(() => toLogin());
  }, [ready, me]);
  const can = React.useCallback((p: string) => !!me?.permissions.includes(p), [me]);
  const signOut = async () => { await api('/admin/auth/logout', { body: {} }).catch(() => undefined); setMe(null); window.location.assign('/'); };
  if (!ready || !me) return <Spinner label="Checking your session" />;
  return <Ctx.Provider value={{ me, can, reload: load, signOut }}>{children}</Ctx.Provider>;
}
