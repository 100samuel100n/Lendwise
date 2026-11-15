'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { api, useApi } from '@lending/api-client';
import { PRODUCT_TYPES } from '@lending/shared';
import { Button, Card, DataTable, PageHeader, StatusBadge } from '@lending/ui';
import { JsonModal } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';

const TEMPLATE = (t = PRODUCT_TYPES[0]) => ({ code: 'NEW_PRODUCT', productType: t.code, name: t.name, category: t.category, description: '', countries: [], currency: 'USD', minAmountMinor: 100000, maxAmountMinor: 5000000, minTermPeriods: 6, maxTermPeriods: 60, allowedFrequencies: ['MONTHLY'], repaymentStructure: t.structure, interestMethod: 'ANNUITY', rateType: 'FIXED', dayCount: 'ACT_365', baseRatePct: 10, balloonAllowed: false, secured: t.secured, collateralTypes: t.collateralTypes, maxLtvPct: t.secured ? 80 : undefined, fees: [], earlyRepayment: { allowed: true, feeType: 'NONE' }, lateFee: { type: 'NONE' }, allocationOrder: ['PENALTY', 'FEE', 'TAX', 'INTEREST', 'PRINCIPAL'], affordabilityPolicy: {}, approvalAuthority: 'UNDERWRITER', automatedDecisioningAllowed: false, delinquencyPolicy: { dueSoonDays: 5, pastDueFromDays: 1, delinquentFromDays: 30, defaultFromDays: 90 }, hardshipPolicy: { enabled: true, options: ['PAYMENT_HOLIDAY'] }, requiredDocuments: [], offerValidityDays: 14 });
export default function Products() {
  const router = useRouter(); const p = useApi<any[]>('/admin/products'); const [open, setOpen] = React.useState(false); const can = useCan('product:write');
  return (<><PageHeader title="Loan products" subtitle="All terms, pricing, eligibility and documents are configuration. Versions are immutable once approved; activation needs compliance approval and an active market." actions={can && <Button onClick={() => setOpen(true)}>New product</Button>} />
    <Card padded={false}><DataTable rows={p.data} onRowClick={(r: any) => router.push(`/admin/products/${r.id}`)} columns={[{ key: 'name', header: 'Product' }, { key: 'code', header: 'Code' }, { key: 'category', header: 'Category' }, { key: 'currency', header: 'Ccy' }, { key: 'countries', header: 'Markets', render: (r: any) => r.countries.map((c: any) => `${c.country}${c.enabled ? '✓' : ''}`).join(' ') }, { key: 'v', header: 'Latest version', render: (r: any) => `v${r.versions[0]?.version} ${r.versions[0]?.status}` }, { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> }]} /></Card>
    <JsonModal open={open} onClose={() => setOpen(false)} title="Create product (draft v1)" hint={`Product types: ${PRODUCT_TYPES.map((t) => t.code).join(', ')}`} initial={TEMPLATE()} onSubmit={async (v) => { const r = await api('/admin/products', { body: v }); router.push(`/admin/products/${r.id}`); }} /></>);
}
