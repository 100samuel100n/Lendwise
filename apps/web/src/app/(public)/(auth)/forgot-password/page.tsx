'use client';
import * as React from 'react';
import Link from 'next/link';
import { api } from '@lending/api-client';
import { Alert, Button, Field, Input } from '@lending/ui';
import { AuthCard } from '@/components/AuthCard';

export default function Forgot() {
  const [email, setEmail] = React.useState(''); const [done, setDone] = React.useState(false); const [busy, setBusy] = React.useState(false);
  return (
    <AuthCard>
      <form onSubmit={async (e) => { e.preventDefault(); setBusy(true); await api('/auth/password/forgot', { body: { email } }).catch(() => undefined); setDone(true); setBusy(false); }} className="space-y-4">
        <h1 className="font-display text-[1.75rem] font-medium leading-tight text-ink-900">Reset your password</h1>
        {done ? <Alert tone="ok">If an account exists for that email, we have sent a reset link. It expires in 30 minutes.</Alert> : <><Field label="Email" htmlFor="e"><Input id="e" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field><Button className="w-full" loading={busy} type="submit">Send reset link</Button></>}
        <p className="text-center text-sm"><Link className="font-medium text-brand-700 underline-offset-4 hover:underline" href="/login">Back to sign in</Link></p>
      </form>
    </AuthCard>
  );
}
