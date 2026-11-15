'use client';
import * as React from 'react';
import { useApi, formatMoney, fmtDate } from '@lending/api-client';
import { COLLATERAL_TYPES } from '@lending/shared';
import { Alert, Button, Card, DataTable, Input, PageHeader, StatusBadge } from '@lending/ui';
import { JsonModal, useAction } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';

export default function Collateral() {
  const [customerId, setCustomerId] = React.useState('');
  const q = useApi<any[]>(`/admin/collateral${customerId ? `?customerId=${customerId}` : ''}`, [customerId]);
  const act = useAction(() => q.reload()); const canW = useCan('collateral:write');
  const [m, setM] = React.useState<{ kind: string; asset?: any } | null>(null);
  return (<><PageHeader title="Collateral registry" subtitle="Assets, valuations and liens. LTV is computed from the latest valuation; the daily monitor flags breaches." actions={canW && <Button onClick={() => setM({ kind: 'new' })}>Register asset</Button>} />
    {act.banner}
    <div className="mb-3 max-w-sm"><Input placeholder="Filter by customer id" value={customerId} onChange={(e) => setCustomerId(e.target.value.trim())} /></div>
    <Card padded={false}><DataTable rows={q.data} empty="No collateral" columns={[
      { key: 'description', header: 'Asset' }, { key: 'type', header: 'Type', render: (a: any) => a.type.replace(/_/g, ' ').toLowerCase() }, { key: 'country', header: 'Country' },
      { key: 'v', header: 'Latest value', align: 'right', render: (a: any) => (a.latestValuation ? `${formatMoney(a.latestValuation.valueMinor, a.latestValuation.currency)} · ${fmtDate(a.latestValuation.valuationDate)}` : '—') },
      { key: 'l', header: 'Liens', render: (a: any) => a.liens.filter((l: any) => !l.releasedAt).map((l: any) => `#${l.rank}${l.ltvAtOriginationPct !== null ? ` (${l.ltvAtOriginationPct}% LTV)` : ''}`).join(', ') || '—' },
      { key: 's', header: 'Status', render: (a: any) => <StatusBadge status={a.status} /> },
      { key: 'x', header: '', render: (a: any) => canW && <span className="flex gap-2 text-xs text-brand-700"><button onClick={() => setM({ kind: 'value', asset: a })}>Value</button><button onClick={() => setM({ kind: 'status', asset: a })}>Status</button><button onClick={() => setM({ kind: 'lien', asset: a })}>Lien</button>{a.liens.some((l: any) => !l.releasedAt) && <button onClick={() => setM({ kind: 'release', asset: a })}>Release lien</button>}</span> }]} /></Card>
    <JsonModal open={m?.kind === 'new'} onClose={() => setM(null)} title="Register asset" hint={`type: ${COLLATERAL_TYPES.join(' | ')}. Owner: ownerCustomerId or ownerBusinessId.`} initial={{ type: 'VEHICLE', description: '', country: 'GB', ownerCustomerId: '', registryRef: '', insuranceExpiry: '' }} onSubmit={async (v) => { for (const k of ['ownerCustomerId', 'ownerBusinessId', 'registryRef', 'insuranceExpiry']) if (!v[k]) delete v[k]; return act.run('/admin/collateral', v); }} />
    <JsonModal open={m?.kind === 'value'} onClose={() => setM(null)} title={`Record valuation — ${m?.asset?.description ?? ''}`} hint="valueMinor is in minor units (e.g. cents). method: FULL_APPRAISAL | DESKTOP | AVM | INDEX | MARKET_QUOTE" initial={{ valueMinor: 0, currency: 'GBP', method: 'FULL_APPRAISAL', valuer: '', valuationDate: new Date().toISOString().slice(0, 10), nextDue: '' }} onSubmit={async (v) => { if (!v.nextDue) delete v.nextDue; return act.run(`/admin/collateral/${m!.asset.id}/valuations`, v); }} />
    <JsonModal open={m?.kind === 'status'} onClose={() => setM(null)} title="Change status" hint="ACTIVE needs a valuation (and valid insurance for insurable types). RELEASED needs all liens released." initial={{ status: 'ACTIVE', reason: '' }} onSubmit={(v) => act.run(`/admin/collateral/${m!.asset.id}/status`, v)} />
    <JsonModal open={m?.kind === 'lien'} onClose={() => setM(null)} title="Attach lien" hint="Provide exactly one of loanId or applicationId. LTV is computed automatically." initial={{ applicationId: '', loanId: '', rank: 1, registryRef: '' }} onSubmit={async (v) => { for (const k of ['applicationId', 'loanId', 'registryRef']) if (!v[k]) delete v[k]; return act.run(`/admin/collateral/${m!.asset.id}/liens`, v); }} />
    <JsonModal open={m?.kind === 'release'} onClose={() => setM(null)} title="Release lien" hint={`Lien ids: ${m?.asset?.liens?.filter((l: any) => !l.releasedAt).map((l: any) => l.id).join(', ')}`} initial={{ lienId: '', reason: '' }} onSubmit={(v) => act.run(`/admin/collateral/liens/${v.lienId}/release`, { reason: v.reason })} />
    <div className="mt-4"><Alert tone="info">Lien release is only possible after the loan is closed. Valuations are append-only history.</Alert></div></>);
}
