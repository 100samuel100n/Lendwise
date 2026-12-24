import { KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { Rosette } from '@/components/site/PageHero';

const POINTS: [typeof Lock, string][] = [
  [KeyRound, 'Passkeys and authenticator apps are supported.'],
  [Lock, 'Sensitive actions always ask for a fresh confirmation.'],
  [ShieldCheck, 'We never ask for your password or one-time codes by phone, email or text.'],
];

/** Sign-in / registration frame: a quiet form on the right, a reassurance panel with the engraved rosette on the left (desktop only). */
export function AuthCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="wrap py-8 sm:py-14">
      <div className="mx-auto grid max-w-md overflow-hidden rounded-3xl bg-white shadow-premium ring-1 ring-ink-200/70 lg:max-w-5xl lg:grid-cols-[.9fr_1.1fr]">
        <aside className="on-dark relative isolate hidden flex-col justify-between overflow-hidden bg-brand-950 p-10 text-white lg:flex">
          <Rosette className="-bottom-40 -left-40 -z-10 h-[30rem] w-[30rem] bg-accent-300/[.2]" />
          <h2 className="max-w-[14ch] font-display text-4xl font-normal leading-[1.1] text-white">Your account, protected.</h2>
          <ul className="mt-16 space-y-4 text-[15px] leading-6 text-ink-200">{POINTS.map(([I, t]) => <li key={t} className="flex gap-3"><I className="mt-0.5 h-[18px] w-[18px] shrink-0 text-accent-300" aria-hidden />{t}</li>)}</ul>
        </aside>
        <div className="p-6 sm:p-10">{children}</div>
      </div>
    </div>
  );
}
