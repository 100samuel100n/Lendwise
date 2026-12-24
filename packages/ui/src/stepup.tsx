'use client';
import * as React from 'react';
import { api, setStepUpHandler, ApiError } from '@lending/api-client';
import { Button, Modal, ErrorAlert, Alert } from './components';
import { Input, Field } from './forms';

/**
 * Global step-up authentication. Any API call that returns STEP_UP_REQUIRED opens this dialog; on success the original call
 * is retried transparently. Methods: authenticator app, passkey, SMS code (if a verified phone exists), backup code.
 */
/** One URL, two areas: staff pages live under /admin, everything else (customer portal) uses the customer audience. */
const isStaffArea = () => typeof window !== 'undefined' && (window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/'));

export function StepUpProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const resolver = React.useRef<((ok: boolean) => void) | null>(null);
  const [opts, setOpts] = React.useState<{ methods: string[]; passkey?: any }>({ methods: [] });
  const [method, setMethod] = React.useState('TOTP');
  const [code, setCode] = React.useState('');
  const [err, setErr] = React.useState<ApiError | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [sent, setSent] = React.useState(false);

  React.useEffect(() => {
    setStepUpHandler(async () => {
      try {
        const o = await api(`${isStaffArea() ? '/admin/auth' : '/auth'}/step-up/options`, { audience: isStaffArea() ? 'STAFF' : 'CUSTOMER', noRetry: true });
        setOpts(o); setMethod(o.methods.includes('TOTP') ? 'TOTP' : o.methods.includes('PASSKEY') ? 'PASSKEY' : o.methods[0] ?? 'TOTP');
      } catch { setOpts({ methods: ['TOTP'] }); }
      setCode(''); setErr(null); setSent(false); setOpen(true);
      return new Promise<boolean>((res) => { resolver.current = res; });
    });
    return () => setStepUpHandler(null);
  }, []);

  const staff = isStaffArea();
  const prefix = staff ? '/admin/auth' : '/auth';
  const aud = staff ? 'STAFF' : 'CUSTOMER';
  const finish = (ok: boolean) => { setOpen(false); resolver.current?.(ok); resolver.current = null; };

  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      if (method === 'PASSKEY') {
        const { startAuthentication } = await import('@simplewebauthn/browser');
        const resp = await startAuthentication(opts.passkey);
        await api(`${prefix}/step-up`, { audience: aud, body: { method: 'PASSKEY', passkeyResponse: resp }, noRetry: true });
      } else await api(`${prefix}/step-up`, { audience: aud, body: { method, code }, noRetry: true });
      finish(true);
    } catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  return (
    <>
      {children}
      <Modal open={open} onClose={() => finish(false)} title="Confirm it’s you" size="sm"
        footer={<><Button variant="secondary" onClick={() => finish(false)}>Cancel</Button><Button loading={busy} onClick={submit} disabled={method !== 'PASSKEY' && code.length < 6}>{method === 'PASSKEY' ? 'Use passkey' : 'Confirm'}</Button></>}>
        <div className="space-y-4">
          <p className="text-sm text-ink-600">For your security, please re-confirm your identity to continue. This protects sensitive actions like signing, payments and viewing protected information.</p>
          <ErrorAlert error={err} />
          {opts.methods.length > 1 && (
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Verification method">
              {opts.methods.map((m) => <button key={m} role="radio" aria-checked={method === m} onClick={() => { setMethod(m); setCode(''); }} className={`rounded-full px-3 py-1 text-xs ring-1 ring-inset ${method === m ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-ink-700 ring-ink-300'}`}>{{ TOTP: 'Authenticator app', PASSKEY: 'Passkey', SMS: 'Text message', BACKUP_CODE: 'Backup code' }[m] ?? m}</button>)}
            </div>
          )}
          {method === 'SMS' && !sent && <Button variant="secondary" size="sm" onClick={async () => { await api(`${prefix}/step-up/sms`, { audience: aud, method: 'POST' as any, body: {} }).catch(() => undefined); setSent(true); }}>Send me a code</Button>}
          {method === 'SMS' && sent && <Alert tone="info">We sent a code to your verified phone.</Alert>}
          {method !== 'PASSKEY' && <Field label={method === 'BACKUP_CODE' ? 'Backup code' : '6-digit code'} htmlFor="stepup-code"><Input id="stepup-code" autoFocus autoComplete="one-time-code" inputMode={method === 'BACKUP_CODE' ? 'text' : 'numeric'} value={code} onChange={(e) => setCode(e.target.value.trim())} onKeyDown={(e) => e.key === 'Enter' && code.length >= 6 && submit()} /></Field>}
        </div>
      </Modal>
    </>
  );
}
