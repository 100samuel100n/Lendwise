import { Lock, KeyRound, FileLock2, EyeOff, History, ShieldAlert } from 'lucide-react';
export const metadata = { title: 'Security and privacy', description: 'How we protect your identity, documents and data: encryption, strong sign-in, passkeys and strict access controls.', alternates: { canonical: '/security' }, openGraph: { url: '/security' } };
const ITEMS: [any, string, string][] = [
  [KeyRound, 'Strong sign-in', 'Passkeys and authenticator apps are supported. Sensitive actions — signing, payments, viewing protected information — always require a fresh confirmation.'],
  [Lock, 'Encryption everywhere', 'Data is encrypted in transit and at rest. Documents are additionally encrypted per file with keys held in a managed key service.'],
  [FileLock2, 'A separate vault for ID numbers', 'National identification numbers are stored in a physically separate, access-restricted vault. Staff see only a masked value; revealing it needs a second approver and is logged.'],
  [EyeOff, 'Minimal exposure', 'We ask for sensitive identifiers only when needed. Emails and texts never contain balances or account numbers — details stay inside your portal.'],
  [History, 'Tamper-evident audit trail', 'Every access to sensitive records is logged in an append-only, hash-chained trail that staff cannot alter.'],
  [ShieldAlert, 'You are in control', 'See your sign-in history and devices, revoke sessions, manage consents and request access to — or deletion of — your data.'],
];
export default function Security() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-3xl font-semibold">Security & privacy</h1>
      <p className="mt-2 max-w-3xl text-ink-600">We treat your financial and identity data with the highest level of protection. We never claim certifications we do not hold; formal assurance reports are available to business customers on request once issued.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">{ITEMS.map(([I, t, d]) => <div key={t} className="rounded-xl bg-white p-5 ring-1 ring-ink-100"><I className="h-5 w-5 text-brand-600" aria-hidden /><h2 className="mt-2 font-semibold">{t}</h2><p className="mt-1 text-sm text-ink-600">{d}</p></div>)}</div>
      <div className="mt-8 rounded-xl bg-ink-900 p-5 text-sm text-ink-100"><p className="font-semibold text-white">Stay safe</p><p className="mt-1">We will never ask for your password, one-time codes or full card details by phone, email or text. If you are unsure whether a message is from us, sign in to your portal directly and check your secure messages.</p></div>
    </div>
  );
}