'use client';
import * as React from 'react';
import Link from 'next/link';
import { useApi, formatMoney } from '@lending/api-client';
import { Alert, buttonStyles } from '@lending/ui';
import { ArrowRight, Briefcase, Car, CheckCircle2, GraduationCap, Home, Landmark, ShieldCheck, User } from 'lucide-react';
import { useCountry } from '@/lib/country';

export interface PublicProduct { id: string; code: string; name: string; category: string; description?: string; currency: string; minAmountMinor: number; maxAmountMinor: number; minTermPeriods: number; maxTermPeriods: number; frequencies: string[]; secured: boolean; rateType: string; representativeRatePct: number; interestOnlyPeriodsMax: number; balloonAllowed: boolean; fees: { name: string; kind: string; amountMinor?: number; pct?: number; timing: string }[]; earlyRepayment: { allowed: boolean; feeType: string; pct?: number }; requiredDocuments: { kind: string; reason: string; optional: boolean }[] }

export function useProducts(category?: string) {
  const { country } = useCountry();
  const path = country ? `/public/products?country=${country}${category ? `&category=${category}` : ''}` : null;
  const q = useApi<PublicProduct[]>(path);
  // Personal loans always come first, then Business, Mortgage, Asset-backed, Education, High-value
  const ORDER = ['PERSONAL', 'BUSINESS', 'MORTGAGE', 'ASSET_BACKED', 'EDUCATION', 'INSTITUTIONAL'];
  const data = React.useMemo(() => q.data && [...q.data].sort((a, b) => (ORDER.indexOf(a.category) + 1 || 99) - (ORDER.indexOf(b.category) + 1 || 99) || a.name.localeCompare(b.name)), [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...q, data, country };
}

export function NeedCountry() { return <Alert tone="info" title="Choose your country">Loans, rates and requirements differ by country (and in some places by state or province). Select where you live using the country selector in the header or menu.</Alert>; }

const THEME: Record<string, { icon: any; label: string }> = {
  PERSONAL: { icon: User, label: 'Personal' }, BUSINESS: { icon: Briefcase, label: 'Business' }, MORTGAGE: { icon: Home, label: 'Mortgage' },
  ASSET_BACKED: { icon: Car, label: 'Asset finance' }, EDUCATION: { icon: GraduationCap, label: 'Education' }, INSTITUTIONAL: { icon: Landmark, label: 'High value' },
};
const unit = (p: PublicProduct) => (p.frequencies[0] === 'MONTHLY' ? 'months' : 'repayments');

function Skeletons() {
  return <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading loans">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-[26rem] rounded-2xl" />)}</div>;
}

/** One row of the term sheet: label on the left, value on the right, hairline between rows — the way a rate card reads. */
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4 py-3"><dt className="text-sm text-ink-500">{label}</dt><dd className="text-right text-[15px] font-medium tabular-nums text-ink-900">{children}</dd></div>
);

export function ProductCards({ category, cols = 3 }: { category?: string; cols?: 2 | 3 }) {
  const grid = cols === 2 ? 'grid gap-5 md:grid-cols-2' : 'grid gap-5 md:grid-cols-2 xl:grid-cols-3';
  const { data, loading, country, current } = Object.assign(useProducts(category), { current: useCountry().current });
  if (!country) return <NeedCountry />;
  if (loading) return <Skeletons />;
  if (!data?.length) return (
    <div className="rounded-2xl bg-white p-8 text-center shadow-card ring-1 ring-ink-200/70 sm:p-12">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-200"><Landmark className="h-5 w-5" aria-hidden /></span>
      <h3 className="mt-5 font-display text-2xl font-medium text-ink-900">{current?.available ? 'No loans match this location yet' : 'Not available yet'}</h3>
      <p className="mx-auto mt-2 max-w-md text-[15px] leading-6 text-ink-600">{current?.name ?? 'This location'} {category ? 'does not yet have this type of loan open' : current?.available ? 'has loans open in other states or loan types — try choosing a different state, or view all loan types.' : 'is not open for lending yet'}. We only open a market once all regulatory requirements have been completed and approved.</p>
      <Link href="/countries" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">See where we lend<ArrowRight className="h-4 w-4" aria-hidden /></Link>
    </div>
  );
  return (
    <div className={grid}>
      {data.map((p, i) => {
        const t = THEME[p.category] ?? THEME.PERSONAL; const Icon = t.icon;
        return (
          <article key={p.id} style={{ animationDelay: `${Math.min(i, 5) * 50}ms` }} className="group flex animate-fade-up flex-col rounded-2xl bg-white shadow-card ring-1 ring-ink-200/80 transition duration-300 hover:shadow-lift hover:ring-ink-300">
            <div className="p-6 pb-0">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-brand-700"><Icon className="h-4 w-4" aria-hidden />{t.label}</span>
                {p.secured && <span className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-medium text-accent-700 ring-1 ring-inset ring-accent-200"><ShieldCheck className="h-3 w-3" aria-hidden />Secured</span>}
              </div>
              <h3 className="mt-4 font-display text-[1.7rem] font-medium leading-[1.15] text-ink-900">{p.name}</h3>
              <p className="mt-2 line-clamp-2 min-h-[3rem] text-[15px] leading-6 text-ink-600">{p.description}</p>
            </div>
            <dl className="mx-6 mt-5 divide-y divide-ink-100 border-y border-ink-100">
              <Row label="Borrow">{formatMoney(p.minAmountMinor, p.currency)} <span className="text-ink-400">to</span> {formatMoney(p.maxAmountMinor, p.currency)}</Row>
              <Row label="Representative rate">{p.representativeRatePct.toFixed(2)}% <span className="text-sm font-normal text-ink-500">{p.rateType.toLowerCase()}</span></Row>
              <Row label="Repay over">{p.minTermPeriods}–{p.maxTermPeriods} <span className="text-sm font-normal text-ink-500">{unit(p)}</span></Row>
            </dl>
            <ul className="mx-6 mt-4 space-y-2 text-sm leading-5 text-ink-700">
              <li className="flex gap-2.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />{p.earlyRepayment.allowed ? (p.earlyRepayment.feeType === 'NONE' ? 'Repay early with no fee' : 'Repay early (a fee may apply)') : 'Fixed repayment schedule'}</li>
              {p.interestOnlyPeriodsMax > 0 && <li className="flex gap-2.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />Optional interest-only period</li>}
              <li className="flex gap-2.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />Full cost shown before you accept</li>
            </ul>
            <div className="mt-auto p-6 pt-6">
              <div className="flex items-center gap-3">
                <Link href="/register" className={buttonStyles({ className: 'flex-1 !py-3' })}>Apply now<ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden /></Link>
                <Link className={buttonStyles({ variant: 'secondary', className: '!py-3' })} href={`/calculator?product=${p.id}`}>Calculate</Link>
              </div>
              <p className="mt-3 text-xs leading-5 text-ink-500">The rate you are offered depends on your circumstances. <Link className="underline underline-offset-2 hover:text-ink-800" href="/rates-and-fees">Rates & fees</Link></p>
            </div>
          </article>
        );
      })}
    </div>
  );
}
