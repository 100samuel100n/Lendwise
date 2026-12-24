'use client';
import * as React from 'react';
import Link from 'next/link';
import { api, ApiError, formatMoney, fmtDate, useApi } from '@lending/api-client';
import { COLLATERAL_TYPES } from '@lending/shared';
import { Alert, Button, Card, ErrorAlert, PageHeader, Spinner, StatusBadge } from '@lending/ui';
import { Gem, Trash2 } from 'lucide-react';
import { CollateralDeclare } from '@/components/portal/CollateralDeclare';

const pretty = (t: string) => t.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** Every asset the customer has declared — the same list the application's Security step picks from. Shows which applications use each asset and lets a pending asset be deleted. */
export default function Collateral() {
  const q = useApi<any[]>('/me/collateral'); const [adding, setAdding] = React.useState(false); const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState('');
  const remove = async (a: any) => {
    if (!window.confirm(`Delete this ${pretty(a.type).toLowerCase()}? Its photos and documents are permanently deleted too.`)) return;
    setBusy(a.id); setErr(null); try { await api(`/me/collateral/${a.id}`, { method: 'DELETE' }); q.reload(); } catch (e) { setErr(e as ApiError); } finally { setBusy(''); }
  };
  return (<><PageHeader title="Assets you offer as security" subtitle="Declare an asset with photos and documents; we verify and value it before it can secure a loan" actions={!adding ? <Button onClick={() => setAdding(true)}>Declare an asset</Button> : undefined} />
    {adding ? <CollateralDeclare allowedTypes={[...COLLATERAL_TYPES]} onCancel={() => setAdding(false)} onDone={() => { setAdding(false); q.reload(); }} /> : (
      <div className="space-y-4">
        <Alert tone="info">Pledging an asset gives the lender a legal claim on it until the loan is repaid. Valid insurance is required for property, vehicles, equipment and machinery. Assets you declare here are available in the Security step of any application.</Alert>
        <ErrorAlert error={err} />
        {!q.data ? <Spinner /> : !q.data.length ? <Card className="!rounded-2xl"><div className="py-10 text-center"><Gem className="mx-auto h-8 w-8 text-ink-300" /><p className="mt-3 font-medium text-ink-800">No assets declared yet</p><p className="mx-auto mt-1 max-w-md text-sm text-ink-500">Property, vehicles, equipment, savings, shares and more can secure a loan and often lower your rate.</p><Button className="mt-4" onClick={() => setAdding(true)}>Declare your first asset</Button></div></Card>
          : <div className="grid gap-4 md:grid-cols-2">{q.data.map((a: any) => <Card key={a.id} className="!rounded-2xl"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{pretty(a.type)}</p><p className="mt-1 font-semibold text-ink-900">{a.description}</p></div><StatusBadge status={a.status} /></div>
            <p className="mt-4 text-2xl font-semibold tabular-nums text-ink-900">{a.latestValuation ? formatMoney(a.latestValuation.valueMinor, a.latestValuation.currency) : '—'}</p><p className="text-xs text-ink-500">{a.latestValuation ? `Valued ${fmtDate(a.latestValuation.valuationDate)}` : 'Awaiting independent valuation'}</p>
            <div className="mt-3 border-t border-ink-100 pt-3 text-xs text-ink-600">{a.usedIn?.length ? <>Put forward for: {a.usedIn.map((u: any, i: number) => <React.Fragment key={u.id}>{i > 0 && ', '}<Link className="text-brand-700 underline" href={`/portal/applications/${u.id}`}>{u.reference}</Link></React.Fragment>)}</> : 'Not used in any application yet'}</div>
            {a.status === 'PENDING' && <div className="mt-3 text-right"><Button size="sm" variant="danger" loading={busy === a.id} onClick={() => remove(a)}><Trash2 className="h-3.5 w-3.5" />Delete</Button></div>}</Card>)}</div>}
      </div>)}</>);
}