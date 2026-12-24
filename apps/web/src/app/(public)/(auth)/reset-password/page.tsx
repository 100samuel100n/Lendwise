'use client';
import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, ApiError } from '@lending/api-client';
import { Alert, Button, ErrorAlert, Field, Input, Spinner } from '@lending/ui';
import { AuthCard } from '@/components/AuthCard';

function ResetForm() {
  const sp = useSearchParams(); const router = useRouter();
  const [pw, setPw] = React.useState(''); const [err, setErr] = React.useState<ApiError | null>(null); const [ok, setOk] = React.useState(false); const [busy, setBusy] = React.useState(false);
  const token = sp.get('token');
  if (!token) return <Alert tone="bad">This reset link is incomplete. Please request a new one.</Alert>;
  return (
    <form onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await api('/auth/password/reset', { body: { token, password: pw } }); setOk(true); setTimeout(() => router.push('/login?reset=1'), 1200); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } }} className="space-y-4">
      <h1 className="font-display text-[1.75rem] font-medium leading-tight text-ink-900">Choose a new password</h1><ErrorAlert error={err} />{ok && <Alert tone="ok">Password saved. Staff accounts will set up two-factor authentication at first sign-in.</Alert>}
      <Field label="New password" htmlFor="p" hint="At least 12 characters with upper-case, lower-case and a number."><Input id="p" type="password" autoComplete="new-password" minLength={12} required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
      <Button className="w-full" loading={busy} type="submit">Update password</Button>
    </form>
  );
}
export default function Reset() { return <AuthCard><React.Suspense fallback={<Spinner />}><ResetForm /></React.Suspense></AuthCard>; }
