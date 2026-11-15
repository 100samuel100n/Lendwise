'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { formatMoney, useApi } from '@lending/api-client';
import { Badge, Button, Card, DataTable, Field, Input, Modal, PageHeader, Select, StatusBadge, Tabs, Textarea } from '@lending/ui';
import { useAction } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';
import { fmtDateTime } from '@/components/admin/Page';

export default function Collections() {
  const router = useRouter(); const [tab, setTab] = React.useState('cases'); const cases = useApi<any[]>('/admin/collections/cases'); const hs = useApi<any[]>('/admin/hardship'); const dp = useApi<any[]>('/admin/disputes');
  const [sel, setSel] = React.useState<any>(null); const [f, setF] = React.useState<any>({ outcome: 'OFFERED', rationale: '' }); const act = useAction(() => { setSel(null); hs.reload(); dp.reload(); }); const canH = useCan('collections:hardship_decide');
  return (<><PageHeader title="Collections" subtitle="Contact is permitted only within each market's approved rules; vulnerable customers, disputes and hardship requests suppress contact and late charges." />
    <Tabs value={tab} onChange={setTab} tabs={[{ key: 'cases', label: 'Cases', badge: cases.data?.length }, { key: 'hardship', label: 'Hardship', badge: hs.data?.length }, { key: 'disputes', label: 'Disputes' }]} />
    <Card padded={false} className="mt-4">
      {tab === 'cases' && <DataTable rows={cases.data} onRowClick={(c: any) => router.push(`/admin/collections/${c.id}`)} empty="No cases" columns={[{ key: 'loanNumber', header: 'Loan' }, { key: 'customer', header: 'Customer', render: (c: any) => <>{c.customer}{c.vulnerable && <Badge tone="info"> vulnerable</Badge>}</> }, { key: 'dpd', header: 'DPD' }, { key: 'stage', header: 'Stage' }, { key: 'arrears', header: 'Arrears', align: 'right', render: (c: any) => formatMoney(c.arrearsMinor, c.currency) }, { key: 'status', header: 'Status', render: (c: any) => <StatusBadge status={c.status} /> }, { key: 'holdReason', header: 'Hold', render: (c: any) => c.holdReason ?? '—' }]} />}
      {tab === 'hardship' && <DataTable rows={hs.data} onRowClick={canH ? setSel : undefined} empty="No requests" columns={[{ key: 'createdAt', header: 'Received', render: (h: any) => fmtDateTime(h.createdAt) }, { key: 'reasonCode', header: 'Reason' }, { key: 'requestedRelief', header: 'Relief requested' }, { key: 'status', header: 'Status', render: (h: any) => <StatusBadge status={h.status} /> }]} />}
      {tab === 'disputes' && <DataTable rows={dp.data} empty="No disputes" columns={[{ key: 'createdAt', header: 'Opened', render: (d: any) => fmtDateTime(d.createdAt) }, { key: 'description', header: 'Description' }, { key: 'status', header: 'Status', render: (d: any) => <StatusBadge status={d.status} /> }, { key: 'r', header: '', render: (d: any) => d.status === 'OPEN' ? <Button size="sm" variant="secondary" onClick={() => act.run(`/admin/disputes/${d.id}/resolve`, { outcome: 'RESOLVED_CUSTOMER', resolution: 'Resolved in customer favour after review' })}>Resolve</Button> : null }]} />}
    </Card>
    <Modal open={!!sel} onClose={() => setSel(null)} title="Hardship decision" footer={<Button loading={act.busy} onClick={() => act.run(`/admin/hardship/${sel.id}/decision`, f)}>Record</Button>}>{sel && <div className="space-y-3">{act.banner}<p className="text-sm">Requested: <strong>{sel.requestedRelief}</strong>. Income {sel.monthlyIncomeMinor ?? '—'} / expenses {sel.monthlyExpensesMinor ?? '—'} (minor units). {sel.notes}</p><Field label="Outcome"><Select value={f.outcome} options={[{ value: 'OFFERED', label: 'Offer relief' }, { value: 'DECLINED', label: 'Decline (give reasons)' }]} onChange={(e) => setF({ ...f, outcome: e.target.value })} /></Field><Field label="Rationale"><Textarea value={f.rationale} onChange={(e) => setF({ ...f, rationale: e.target.value })} /></Field><Field label="Relief granted (summary)"><Input onChange={(e) => setF({ ...f, relief: { summary: e.target.value } })} /></Field></div>}</Modal></>);
}
