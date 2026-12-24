'use client';
import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { api, ApiError } from '@lending/api-client';
import { Alert, Button, ErrorAlert, Field, Input, Spinner } from '@lending/ui';
import { AuthCard } from '@/components/AuthCard';
import { GoogleButton } from '@/components/GoogleButton';

type Challenge = { id: string; methods: string[] };
type Enrol = { token: string; deviceId?: string; uri?: string; secret?: string };
type Done = { audience: 'CUSTOMER' | 'STAFF'; redirectTo: string };

const METHOD_LABEL: Record<string, string> = { TOTP: 'Authenticator app', PASSKEY: 'Passkey', SMS: 'Text message', BACKUP_CODE: 'Backup code' };
const GOOGLE_ERRORS: Record<string, string> = {
  GOOGLE_DISABLED: 'Google sign-in is not available right now.',
  GOOGLE_STATE: 'That Google sign-in expired or was opened in a different browser. Please try again.',
  GOOGLE_EMAIL_UNVERIFIED: 'Your Google account’s email address is not verified, so we cannot use it.',
  GOOGLE_FAILED: 'Google sign-in did not complete. Please try again.',
  ACCOUNT_DISABLED: 'This account is not active. Contact support.',
  ACCOUNT_LOCKED: 'This account is temporarily locked. Try again later.',
  LOGIN_BLOCKED: 'This sign-in was blocked for your protection. Contact your administrator.',
  RATE_LIMITED: 'Too many attempts. Please wait a few minutes.',
  access_denied: 'You cancelled the Google sign-in.',
};

/**
 * THE sign-in page for everyone (customers and staff). Email+password or Google. The API decides from the ACCOUNT TYPE where to send
 * you: customers → /portal/dashboard, staff → /admin. A deep link (?next=) is honoured only inside the area your role may use.
 */
function LoginForm() {
  const sp = useSearchParams();
  const [email, setEmail] = React.useState(''); const [password, setPassword] = React.useState('');
  const [ch, setCh] = React.useState<Challenge | null>(null); const [method, setMethod] = React.useState('TOTP'); const [code, setCode] = React.useState(''); const [smsSent, setSmsSent] = React.useState(false);
  const [enrol, setEnrol] = React.useState<Enrol | null>(null); const [backup, setBackup] = React.useState<string[] | null>(null); const [done, setDone] = React.useState<Done | null>(null);
  const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false);
  const googleError = sp.get('google_error');
  const next = sp.get('next');

  const go = React.useCallback((d: Done) => {
    const area = d.audience === 'STAFF' ? '/admin' : '/portal';
    const ok = next && next.startsWith('/') && !next.startsWith('//') && (next === area || next.startsWith(area + '/'));
    window.location.assign(ok ? next! : d.redirectTo); // full navigation: keeps the session cookie handshake simple
  }, [next]);

  const afterAuth = (r: any) => { const d = { audience: r.audience, redirectTo: r.redirectTo } as Done; if (r.backupCodes) { setBackup(r.backupCodes); setDone(d); } else go(d); };

  /** Shared by password sign-in and the Google return trip: what the server says must happen next. */
  const handleStep = async (r: any) => {
    if (r.status === 'OK') return afterAuth(r);
    if (r.status === 'MFA_REQUIRED') { setCh({ id: r.challengeId, methods: r.methods }); setMethod(r.methods.includes('TOTP') ? 'TOTP' : r.methods.includes('PASSKEY') ? 'PASSKEY' : r.methods[0]); setCode(''); }
    if (r.status === 'MFA_ENROLLMENT_REQUIRED') { const s = await api('/auth/enrol/start', { body: { enrollmentToken: r.enrollmentToken } }); setEnrol({ token: r.enrollmentToken, deviceId: s.deviceId, uri: s.otpauthUri, secret: s.secret }); setCode(''); }
  };

  // Returning from Google: the server parked "what happens next" (MFA / enrolment) in a short-lived httpOnly cookie.
  React.useEffect(() => {
    if (!sp.get('google')) return;
    setBusy(true);
    api('/auth/google/pending').then((r: any) => handleStep(r)).catch((e) => setErr(e as ApiError)).finally(() => setBusy(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { await handleStep(await api('/auth/sign-in', { body: { email, password } })); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  const verify = async (e?: React.FormEvent) => {
    e?.preventDefault(); setBusy(true); setErr(null);
    try {
      let body: any = { challengeId: ch!.id, method, code };
      if (method === 'PASSKEY') { const opts = await api('/auth/mfa/passkey-options', { body: { challengeId: ch!.id } }); const { startAuthentication } = await import('@simplewebauthn/browser'); body = { challengeId: ch!.id, method, passkeyResponse: await startAuthentication(opts) }; }
      afterAuth(await api('/auth/mfa/verify', { body }));
    } catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  const finishEnrol = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { afterAuth(await api('/auth/enrol/finish', { body: { enrollmentToken: enrol!.token, deviceId: enrol!.deviceId, code } })); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };

  if (backup && done) return <div className="space-y-4"><h1 className="font-display text-[1.75rem] font-medium leading-tight text-ink-900">Save your backup codes</h1><Alert tone="warn">Store these somewhere safe (a password manager). Each works once and they will not be shown again.</Alert><div className="grid grid-cols-2 gap-1 rounded-xl bg-ink-50 p-4 font-mono text-sm tabular-nums">{backup.map((c) => <span key={c}>{c}</span>)}</div><Button className="w-full" onClick={() => go(done)}>I have saved them — continue</Button></div>;
  if (enrol) return (
    <form onSubmit={finishEnrol} className="space-y-4"><h1 className="font-display text-[1.75rem] font-medium leading-tight text-ink-900">Set up two-factor authentication</h1>
      <Alert tone="info">Multi-factor authentication is mandatory for staff. Scan with an authenticator app, then enter the 6-digit code. You can add a passkey later in Access management.</Alert>
      <ErrorAlert error={err} />
      <div className="flex justify-center rounded-lg bg-white p-3 ring-1 ring-ink-100"><QRCodeSVG value={enrol.uri ?? ''} size={168} /></div>
      <p className="break-all text-center text-xs text-ink-500">Manual key: {enrol.secret}</p>
      <Field label="6-digit code" htmlFor="enrol-code"><Input id="enrol-code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.trim())} /></Field>
      <Button className="w-full" loading={busy} type="submit">Enable and sign in</Button>
    </form>);
  if (ch) return (
    <form onSubmit={verify} className="space-y-4"><h1 className="font-display text-[1.75rem] font-medium leading-tight text-ink-900">Verify it’s you</h1>
      <ErrorAlert error={err} />
      <div className="flex flex-wrap gap-2">{ch.methods.map((m) => <button type="button" key={m} onClick={() => { setMethod(m); setCode(''); setErr(null); }} className={`rounded-full px-3 py-1 text-xs ring-1 ring-inset ${method === m ? 'bg-brand-600 text-white ring-brand-600' : 'ring-ink-300'}`}>{METHOD_LABEL[m] ?? m}</button>)}</div>
      {method === 'SMS' && !smsSent && <Button type="button" variant="secondary" size="sm" onClick={async () => { await api('/auth/mfa/sms', { body: { challengeId: ch.id } }).catch(() => undefined); setSmsSent(true); }}>Send code</Button>}
      {method === 'SMS' && smsSent && <Alert tone="info">We sent a code to your verified phone.</Alert>}
      {method !== 'PASSKEY' && <Field label={method === 'BACKUP_CODE' ? 'Backup code' : 'Code'} htmlFor="mfa-code"><Input id="mfa-code" autoFocus autoComplete="one-time-code" inputMode={method === 'BACKUP_CODE' ? 'text' : 'numeric'} value={code} onChange={(e) => setCode(e.target.value.trim())} /></Field>}
      <Button className="w-full" loading={busy} type="submit">{method === 'PASSKEY' ? 'Use passkey' : 'Verify'}</Button>
    </form>);
  return (
    <div className="space-y-4"><h1 className="font-display text-[1.75rem] font-medium leading-tight text-ink-900">Sign in</h1>
      {sp.get('expired') && <Alert tone="info">Your session ended for your security. Please sign in again.</Alert>}
      {sp.get('reset') && <Alert tone="ok">Your password has been updated. Please sign in.</Alert>}
      {sp.get('verified') && <Alert tone="ok">Your email address is confirmed. Please sign in.</Alert>}
      {googleError && <Alert tone="bad">{GOOGLE_ERRORS[googleError] ?? 'Google sign-in did not complete. Please try again.'}</Alert>}
      <GoogleButton next={next} />
      <form onSubmit={signIn} className="space-y-4">
        <ErrorAlert error={err} />
        {err?.code === 'EMAIL_NOT_VERIFIED' && <p className="text-sm"><Link className="font-medium text-brand-700 underline underline-offset-2" href={`/verify-email?email=${encodeURIComponent(email)}`}>Enter your confirmation code</Link></p>}
        <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password" htmlFor="pw"><Input id="pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <Button className="w-full" loading={busy} type="submit">Sign in</Button>
        <div className="flex justify-between text-sm"><Link className="font-medium text-brand-700 underline-offset-4 hover:underline" href="/forgot-password">Forgot password?</Link><Link className="font-medium text-brand-700 underline-offset-4 hover:underline" href="/register">Create account</Link></div>
      </form>
    </div>);
}

export default function LoginPage() {
  return <AuthCard><React.Suspense fallback={<Spinner />}><LoginForm /></React.Suspense></AuthCard>;
}