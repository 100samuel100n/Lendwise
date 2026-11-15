'use client';
import * as React from 'react';
import { api, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, Field, Input, PageHeader, Spinner, StatusBadge } from '@lending/ui';
import { JsonModal, useAction } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';
export default function Product({ params }: { params: { id: string } }) {
  const p = useApi<any>(`/admin/products/${params.id}`); const act = useAction(() => p.reload()); const [ref, setRef] = React.useState(''); const [edit, setEdit] = React.useState<any>(null); const [tiers, setTiers] = React.useState(false);
  const canW = useCan('product:write'); const canA = useCan('product:approve');
  if (!p.data) return <Spinner />; const d = p.data;
  return (<><PageHeader title={d.name} subtitle={`${d.code} · ${d.category} · ${d.currency}`} actions={<>{canW && <Button variant="secondary" onClick={() => setEdit(d.versions[0].config)}>New version from latest</Button>}{canW && <Button variant="secondary" onClick={() => setTiers(true)}>Pricing policy</Button>}{canA && <Button variant="danger" onClick={() => act.run(`/admin/products/${d.id}/status`, { status: 'SUSPENDED', reason: 'Manual suspension' })}>Suspend</Button>}</>} />
    {act.banner}<StatusBadge status={d.status} />
    <Card title="Versions" className="mt-4" padded={false}><DataTable rows={d.versions} columns={[{ key: 'version', header: 'v' }, { key: 'status', header: 'Status', render: (v: any) => <StatusBadge status={v.status} /> }, { key: 'legalReviewRef', header: 'Legal review ref' }, { key: 'rate', header: 'Base rate', render: (v: any) => `${v.config.baseRatePct}% ${v.config.rateType}` }, { key: 'act', header: '', render: (v: any) => <div className="flex items-center gap-1">
      {v.status === 'DRAFT' && canW && <Button size="sm" variant="secondary" onClick={() => act.run(`/admin/product-versions/${v.id}/submit`)}>Submit to compliance</Button>}
      {v.status === 'PENDING_COMPLIANCE' && canA && <><Input className="w-44" placeholder="Legal review ref" value={ref} onChange={(e) => setRef(e.target.value)} /><Button size="sm" onClick={() => act.run(`/admin/product-versions/${v.id}/approve`, { legalReviewRef: ref })}>Approve</Button></>}
      {v.status === 'APPROVED' && canA && <Button size="sm" onClick={() => act.run(`/admin/product-versions/${v.id}/activate`)}>Activate</Button>}</div> }]} /></Card>
    <Alert tone="info">Approver must differ from the author; activation must differ from the approver, and requires an ACTIVE compliance profile for the product category in each selected market.</Alert>
    <Card title="Pricing policies" className="mt-4" padded={false}><DataTable rows={d.pricingPolicies} empty="Base rate applies" columns={[{ key: 'version', header: 'v' }, { key: 'status', header: 'Status', render: (v: any) => <StatusBadge status={v.status} /> }, { key: 'tiers', header: 'Tiers', render: (v: any) => v.tiers.map((t: any) => `${t.riskBand}:${t.annualRatePct}%`).join(' ') }, { key: 'a', header: '', render: (v: any) => v.status === 'DRAFT' && canA ? <Button size="sm" onClick={() => act.run(`/admin/pricing-policies/${v.id}/approve`)}>Approve</Button> : null }]} /></Card>
    <JsonModal open={!!edit} onClose={() => setEdit(null)} title="Create new version (draft)" initial={edit} onSubmit={async (v) => { await api(`/admin/products/${d.id}/versions`, { body: v }); p.reload(); }} />
    <JsonModal open={tiers} onClose={() => setTiers(false)} title="Draft pricing policy" hint="riskBand matches the credit scorecard bands; rates must come from approved pricing policy." initial={{ tiers: [{ riskBand: 'A', annualRatePct: 0 }] }} onSubmit={async (v) => { await api(`/admin/products/${d.id}/pricing-policies`, { body: v }); p.reload(); }} /></>);
}
void Field;
