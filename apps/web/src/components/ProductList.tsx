'use client';
import * as React from 'react';
import Link from 'next/link';
import { useApi, formatMoney } from '@lending/api-client';
import { Alert, Badge, Card, Spinner } from '@lending/ui';
import { useCountry } from '@/lib/country';

export interface PublicProduct { id: string; code: string; name: string; category: string; description?: string; currency: string; minAmountMinor: number; maxAmountMinor: number; minTermPeriods: number; maxTermPeriods: number; frequencies: string[]; secured: boolean; rateType: string; representativeRatePct: number; interestOnlyPeriodsMax: number; balloonAllowed: boolean; fees: { name: string; kind: string; amountMinor?: number; pct?: number; timing: string }[]; earlyRepayment: { allowed: boolean; feeType: string; pct?: number }; requiredDocuments: { kind: string; reason: string; optional: boolean }[] }

export function useProducts(category?: string) {
  const { country, region } = useCountry();
  const path = country ? `/public/products?country=${country}${region ? `&region=${region}` : ''}${category ? `&category=${category}` : ''}` : null;
  return { ...useApi<PublicProduct[]>(path), country };
}

export function NeedCountry() { return <Alert tone="info" title="Choose your country">Loans, rates and requirements differ by country (and in some places by state or province). Select where you live using the selector at the top of the page.</Alert>; }

export function ProductCards({ category }: { category?: string }) {
  const { data, loading, country, current } = Object.assign(useProducts(category), { current: useCountry().current });
  if (!country) return <NeedCountry />;
  if (loading) return <Spinner />;
  if (!data?.length) return <Alert tone="warn" title="Not available yet">{current?.name ?? 'This location'} {category ? 'does not yet have this type of loan available' : 'has no loans available yet'}. We only open a market once all regulatory requirements have been completed and approved.</Alert>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {data.map((p) => (
        <Card key={p.id} title={<span className="flex items-center gap-2">{p.name}{p.secured && <Badge tone="info">Secured</Badge>}</span>}>
          <p className="text-sm text-ink-600">{p.description}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-ink-500">Amount</dt><dd className="font-medium">{formatMoney(p.minAmountMinor, p.currency)} – {formatMoney(p.maxAmountMinor, p.currency)}</dd></div>
            <div><dt className="text-xs text-ink-500">Term</dt><dd className="font-medium">{p.minTermPeriods} – {p.maxTermPeriods} repayments</dd></div>
            <div><dt className="text-xs text-ink-500">Representative rate</dt><dd className="font-medium">{p.representativeRatePct.toFixed(2)}% {p.rateType.toLowerCase()}</dd></div>
            <div><dt className="text-xs text-ink-500">Early repayment</dt><dd className="font-medium">{p.earlyRepayment.allowed ? (p.earlyRepayment.feeType === 'NONE' ? 'Allowed, no fee' : 'Allowed, fee may apply') : 'Not available'}</dd></div>
          </dl>
          <div className="mt-4 flex gap-3 text-sm font-medium"><Link className="text-brand-700" href={`/calculator?product=${p.id}`}>Calculate repayments</Link><Link className="text-brand-700" href="/rates-and-fees">Rates & fees</Link></div>
        </Card>
      ))}
    </div>
  );
}
