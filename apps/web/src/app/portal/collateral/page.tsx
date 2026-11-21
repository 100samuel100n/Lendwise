'use client';
import * as React from 'react';
import { formatMoney, fmtDate, useApi } from '@lending/api-client';
import { Alert, Button, Card, PageHeader, Spinner, StatusBadge } from '@lending/ui';
import { Gem } from 'lucide-react';
import { CollateralDeclare } from '@/components/portal/CollateralDeclare';

const pretty = (t: string) => t.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export default function Collateral() {
  const q = useApi<any[]>('/me/collateral'); const [adding, setAdding] = React.useState(false);
  return (<><PageHeader title="Assets you offer as security" subtitle="Declare an asset with photos and documents; we verify and value it before it can secure a loan" actions={!adding ? <Button onClick={() => setAdding(true)}>Declare an asset</Button> : undefined} />
    {adding ? <CollateralDeclare onCancel={() => setAdding(false)} onDone={() => { setAdding(false); q.reload(); }} /> : (
      <div className="space-y-4">
        <Alert tone="info">Pledging an asset gives the lender a legal claim on it until the loan is repaid. Valid insurance is required for property, vehicles, equipment and machinery.</Alert>
        {!q.data ? <Spinner /> : !q.data.length ? <Card className="!rounded-2xl"><div className="py-10 text-center"><Gem className="mx-auto h-8 w-8 text-ink-300" /><p className="mt-3 font-medium text-ink-800">No assets declared yet</p><p className="mx-auto mt-1 max-w-md text-sm text-ink-500">Property, vehicles, equipment, savings, shares and more can secure a loan and often lower your rate.</p><Button className="mt-4" onClick={() => setAdding(true)}>Declare your first asset</Button></div></Card>
          : <div className="grid gap-4 md:grid-cols-2">{q.data.map((a: any) => <Card key={a.id} className="!rounded-2xl"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{pretty(a.type)}</p><p className="mt-1 font-semibold text-ink-900">{a.description}</p></div><StatusBadge status={a.status} /></div>
            <p className="mt-4 text-2xl font-semibold tabular-nums text-ink-900">{a.latestValuation ? formatMoney(a.latestValuation.valueMinor, a.latestValuation.currency) : '—'}</p><p className="text-xs text-ink-500">{a.latestValuation ? `Valued ${fmtDate(a.latestValuation.valuationDate)}` : 'Awaiting independent valuation'}</p></Card>)}</div>}
      </div>)}</>);
}