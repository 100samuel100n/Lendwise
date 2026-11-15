'use client';
import * as React from 'react';
import { api } from '@lending/api-client';

export interface SessionInfo { authenticated: boolean; audience?: 'CUSTOMER' | 'STAFF'; redirectTo?: string }
/** Asks the API (read-only) whether this browser has a live session, and which area its owner belongs to. */
export function useSession(): SessionInfo | null {
  const [s, setS] = React.useState<SessionInfo | null>(null);
  React.useEffect(() => { let alive = true; api<SessionInfo>('/auth/session').then((r) => alive && setS(r)).catch(() => alive && setS({ authenticated: false })); return () => { alive = false; }; }, []);
  return s;
}
