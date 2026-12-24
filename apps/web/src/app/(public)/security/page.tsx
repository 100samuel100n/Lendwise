import { Lock, KeyRound, FileLock2, EyeOff, History, ShieldAlert } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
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
    <>
      <PageHero tone="dark" title="Security and privacy">We treat your financial and identity data with the highest level of protection. We never claim certifications we do not hold; formal assurance reports are available to business customers on request once issued.</PageHero>
      <div className="wrap section">
        <ul className="grid gap-x-14 md:grid-cols-2">
          {ITEMS.map(([I, t, d]) => (
            <li key={t} className="flex gap-5 border-t border-ink-200 py-8">
              <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-200"><I className="h-[18px] w-[18px]" aria-hidden /></span>
              <div><h2 className="font-display text-[1.45rem] font-medium leading-snug text-ink-900">{t}</h2><p className="mt-2 text-[15px] leading-7 text-ink-600">{d}</p></div>
            </li>
          ))}
        </ul>
        <div className="mt-8 rounded-2xl border-l-4 border-accent-500 bg-brand-950 p-6 text-ink-200 sm:p-8"><h2 className="font-display text-2xl font-normal text-white">Stay safe</h2><p className="mt-2 max-w-2xl text-[15px] leading-7">We will never ask for your password, one-time codes or full card details by phone, email or text. If you are unsure whether a message is from us, sign in to your portal directly and check your secure messages.</p></div>
      </div>
    </>
  );
}
