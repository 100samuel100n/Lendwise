import { Check } from 'lucide-react';
import { APPLICATION_STEPS } from '@lending/shared';
import { PageHero, SectionHead } from '@/components/site/PageHero';
export const metadata = { title: 'How it works: apply for a loan online', description: 'See each step from choosing a loan to getting funds: secure ID check, affordability review, clear offer and e-signing.', alternates: { canonical: '/how-it-works' }, openGraph: { url: '/how-it-works' } };
const AFTER = [
  'We run identity, compliance and affordability checks. Some decisions are automated; you can always ask for a person to review.',
  'If approved you receive a personal offer with the total cost, APR and schedule. You can take your time to read it.',
  'You confirm with an extra security check, then funds are sent to a verified bank account in your name.',
  'Repay through your portal; early repayment quotes are always available.',
];
export default function How() {
  return (
    <>
      <PageHero title="How it works">A guided, step-by-step application. We explain why we ask for each piece of information and only ask for what applies to you.</PageHero>
      <div className="wrap section grid gap-16 lg:grid-cols-[1.15fr_.85fr] lg:gap-20">
        <ol aria-label="Application steps">
          {APPLICATION_STEPS.map((s, i) => (
            <li key={s.key} className="relative grid grid-cols-[2.75rem_1fr] gap-x-5 pb-10 last:pb-0">
              <span className="relative z-10 grid h-11 w-11 place-items-center rounded-full bg-white font-display text-lg text-brand-800 ring-1 ring-brand-300">{s.n}</span>
              {i < APPLICATION_STEPS.length - 1 && <span aria-hidden className="absolute left-[1.375rem] top-11 h-[calc(100%-2.75rem)] w-px bg-ink-200" />}
              <div className="pt-1.5"><h2 className="font-display text-2xl font-medium leading-snug text-ink-900">{s.title}</h2><p className="mt-1.5 text-base leading-7 text-ink-600">{s.why}</p></div>
            </li>
          ))}
        </ol>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <SectionHead title="After you apply" className="!mb-6 sm:!mb-6" />
          <ul className="divide-y divide-ink-200 border-y border-ink-200">{AFTER.map((t) => <li key={t} className="flex items-start gap-3 py-4 text-[15px] leading-7 text-ink-700"><Check className="mt-1.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden />{t}</li>)}</ul>
        </aside>
      </div>
    </>
  );
}
