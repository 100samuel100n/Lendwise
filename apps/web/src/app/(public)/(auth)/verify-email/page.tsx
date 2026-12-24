'use client';
import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, ApiError } from '@lending/api-client';
import { Alert, Button, ErrorAlert, Field, Input, Spinner } from '@lending/ui';
import { AuthCard } from '@/components/AuthCard';

function VerifyForm() {
  const sp = useSearchParams(); const router = useRouter();
  const [email, setEmail] = React.useState(sp.get('email') ?? ''); const [code, setCode] = React.useState('');
  const [err, setErr] = React.useState<ApiError | null>(null); const [ok, setOk] = React.useState(false); const [busy, setBusy] = React.useState(false);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(null); try { await api('/auth/verify-email', { body: { email, code } }); setOk(true); setTimeout(() => router.push('/login?verified=1'), 1200); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } };
  return (
    <form onSubmit={submit} className="space-y-4"><h1 className="font-display text-[1.75rem] font-medium leading-tight text-ink-900">Confirm your email</h1>
      <p className="text-sm text-ink-600">Enter the 6-digit code we sent to your email. It expires in 15 minutes.</p>
      <ErrorAlert error={err} />{ok && <Alert tone="ok">Email confirmed. Redirecting to sign in…</Alert>}
      <Field label="Email" htmlFor="e"><Input id="e" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Code" htmlFor="c"><Input id="c" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={code} onChange={(e) => setCode(e.target.value.trim())} /></Field>
      <Button className="w-full" loading={busy} type="submit">Confirm</Button>
    </form>
  );
}
export default function VerifyEmail() { return <AuthCard><React.Suspense fallback={<Spinner />}><VerifyForm /></React.Suspense></AuthCard>; }
