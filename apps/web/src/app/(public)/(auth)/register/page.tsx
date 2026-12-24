'use client';
import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@lending/api-client';
import { Alert, Button, Checkbox, ErrorAlert, Field, Input, Select, countryOptions, useCountryMeta } from '@lending/ui';
import { useCountry } from '@/lib/country';
import { AuthCard } from '@/components/AuthCard';
import { GoogleButton } from '@/components/GoogleButton';

/** Registration collects ONLY what is needed to create a secure account. No national ID, no income, no documents. */
export default function Register() {
  const router = useRouter();
  const { country } = useCountry();
  const options = countryOptions(useCountryMeta());
  const [f, setF] = React.useState({ email: '', password: '', country: '', accountType: 'INDIVIDUAL', language: 'en', accept: false });
  React.useEffect(() => { if (country) setF((x) => (x.country ? x : { ...x, country })); }, [country]); // pre-fill from the header's country choice
  const [err, setErr] = React.useState<ApiError | null>(null); const [msg, setMsg] = React.useState<string | null>(null); const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null); setMsg(null);
    // Tell people what is missing instead of silently disabling the button.
    if (!f.country) return setMsg('Please select the country where you live.');
    if (f.password.length < 12) return setMsg('Your password needs at least 12 characters.');
    if (!f.accept) return setMsg('Please accept the terms of use to continue.');
    setBusy(true);
    try { await api('/auth/register', { body: { email: f.email.trim().toLowerCase(), password: f.password, country: f.country, preferredLanguage: f.language, accountType: f.accountType, acceptTerms: f.accept } }); router.push(`/verify-email?email=${encodeURIComponent(f.email.trim().toLowerCase())}`); }
    catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  return (
    <AuthCard>
      <div className="space-y-4"><h1 className="font-display text-[1.75rem] font-medium leading-tight text-ink-900">Create your account</h1>
        <GoogleButton label="Sign up with Google" />
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Alert tone="info">We only need a few details now. We will ask for identity and financial information later, step by step, and explain why.</Alert>
          <ErrorAlert error={err} />
          {msg && <Alert tone="warn">{msg}</Alert>}
          <Field label="Email" htmlFor="e"><Input id="e" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Password" htmlFor="p" hint="At least 12 characters with upper-case, lower-case and a number. A passphrase works well."><Input id="p" type="password" autoComplete="new-password" required minLength={12} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
          <Field label="Country where you live" htmlFor="c"><Select id="c" required value={f.country} placeholder="Select…" options={options} onChange={(e) => setF({ ...f, country: e.target.value })} /></Field>
          <Field label="I am applying as" htmlFor="t"><Select id="t" value={f.accountType} options={[{ value: 'INDIVIDUAL', label: 'An individual' }, { value: 'BUSINESS', label: 'A business representative' }]} onChange={(e) => setF({ ...f, accountType: e.target.value })} /></Field>
          <Checkbox label={<>I accept the terms of use and have read the <Link className="font-medium text-brand-700 underline underline-offset-2" href="/legal/privacy" target="_blank">privacy notice</Link></>} checked={f.accept} onChange={(v) => setF({ ...f, accept: v })} />
          <Button className="w-full" loading={busy} type="submit">Create account</Button>
          <p className="text-center text-sm">Already registered? <Link className="font-medium text-brand-700 underline-offset-4 hover:underline" href="/login">Sign in</Link></p>
          <p className="text-center text-xs text-ink-500">By signing up with Google you accept the terms of use and privacy notice too.</p>
        </form>
      </div>
    </AuthCard>
  );
}