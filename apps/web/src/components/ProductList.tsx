'use client';
import * as React from 'react';
import Link from 'next/link';
import { useApi, formatMoney } from '@lending/api-client';
import { Alert } from '@lending/ui';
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

export function NeedCountry() { return <Alert tone="info" title="Choose your country">Loans, rates and requirements differ by country (and in some places by state or province). Select where you live using the selector at the top of the page.</Alert>; }

const THEME: Record<string, { icon: any; band: string; label: string }> = {
  PERSONAL: { icon: User, band: 'from-brand-600 to-brand-800', label: 'Personal' }, BUSINESS: { icon: Briefcase, band: 'from-ink-700 to-ink-900', label: 'Business' },
  MORTGAGE: { icon: Home, band: 'from-brand-700 to-ink-900', label: 'Mortgage' }, ASSET_BACKED: { icon: Car, band: 'from-ink-600 to-brand-800', label: 'Asset finance' },
  EDUCATION: { icon: GraduationCap, band: 'from-brand-500 to-brand-700', label: 'Education' }, INSTITUTIONAL: { icon: Landmark, band: 'from-ink-800 to-accent-600', label: 'High value' },
};
const unit = (p: PublicProduct) => (p.frequencies[0] === 'MONTHLY' ? 'months' : 'repayments');

function Skeletons() { return <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-80" />)}</div>; }

export function ProductCards({ category }: { category?: string }) {
  const { data, loading, country, current } = Object.assign(useProducts(category), { current: useCountry().current });
  if (!country) return <NeedCountry />;
  if (loading) return <Skeletons />;
  if (!data?.length) return <div className="rounded-3xl bg-gradient-to-br from-white to-ink-50 p-8 text-center shadow-card ring-1 ring-ink-100"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-ink-900 text-white"><Landmark className="h-5 w-5" /></span><h3 className="mt-4 font-display text-xl font-semibold text-ink-900">{current?.available ? 'No loans match this location yet' : 'Not available yet'}</h3><p className="mx-auto mt-1 max-w-md text-sm text-ink-600">{current?.name ?? 'This location'} {category ? 'does not yet have this type of loan open' : current?.available ? 'has loans open in other states or loan types — try choosing a different state, or view all loan types.' : 'is not open for lending yet'}. We only open a market once all regulatory requirements have been completed and approved.</p><Link href="/countries" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">See where we lend<ArrowRight className="h-4 w-4" /></Link></div>;
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {data.map((p, i) => {
        const t = THEME[p.category] ?? THEME.PERSONAL; const Icon = t.icon;
        return (
          <article key={p.id} style={{ animationDelay: `${i * 60}ms` }} className="group flex animate-fade-up flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-ink-100 transition duration-300 hover:-translate-y-1 hover:shadow-premium hover:ring-brand-300">
            <div className={`relative bg-gradient-to-br ${t.band} p-6 text-white`}>
              <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" aria-hidden />
              <div className="relative flex items-start justify-between"><span className="grid h-11 w-11 place-items-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur"><Icon className="h-5 w-5" aria-hidden /></span>
                {p.secured && <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-white/25"><ShieldCheck className="h-3 w-3" />Secured</span>}</div>
              <p className="relative mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70">{t.label}</p>
              <h3 className="relative mt-1 font-display text-2xl font-semibold tracking-tight">{p.name}</h3>
            </div>
            <div className="flex flex-1 flex-col p-6">
              <p className="line-clamp-2 min-h-[2.5rem] text-sm text-ink-600">{p.description}</p>
              <div className="mt-5 grid grid-cols-2 gap-4 border-y border-ink-100 py-4">
                <div className="col-span-2"><p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">Borrow</p><p className="mt-0.5 font-display text-2xl font-semibold tabular-nums tracking-tight text-ink-900">{formatMoney(p.minAmountMinor, p.currency)} <span className="text-ink-400">–</span> {formatMoney(p.maxAmountMinor, p.currency)}</p></div>
                <div><p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">Rate from</p><p className="mt-0.5 text-lg font-semibold tabular-nums text-brand-700">{p.representativeRatePct.toFixed(2)}%<span className="ml-1 text-xs font-medium text-ink-500">{p.rateType.toLowerCase()}</span></p></div>
                <div><p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">Repay over</p><p className="mt-0.5 text-lg font-semibold tabular-nums text-ink-900">{p.minTermPeriods}–{p.maxTermPeriods}<span className="ml-1 text-xs font-medium text-ink-500">{unit(p)}</span></p></div>
              </div>
              <ul className="mt-4 space-y-1.5 text-sm text-ink-700">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-ok-600" />{p.earlyRepayment.allowed ? (p.earlyRepayment.feeType === 'NONE' ? 'Repay early with no fee' : 'Repay early (fee may apply)') : 'Fixed repayment schedule'}</li>
                {p.interestOnlyPeriodsMax > 0 && <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-ok-600" />Optional interest-only period</li>}
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-ok-600" />Full cost shown before you accept</li>
              </ul>
              <div className="mt-6 flex items-center justify-between gap-3 pt-1">
                <Link href="/register" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brand-500 to-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-brand-600 hover:to-brand-800">Apply now<ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></Link>
                <Link className="whitespace-nowrap text-sm font-medium text-brand-700 hover:underline" href={`/calculator?product=${p.id}`}>Calculate</Link>
              </div><p className="mt-3 text-[11px] leading-snug text-ink-400">Representative rate. The rate you are offered depends on your circumstances. <Link className="underline" href="/rates-and-fees">Rates & fees</Link></p>
            </div>
          </article>
        );
      })}
    </div>
  );
}