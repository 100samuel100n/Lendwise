'use client';
import * as React from 'react';
import { useApi, formatMoney, fmtDate } from '@lending/api-client';
import { Button, Card, DataTable, PageHeader, Spinner, Stat, StatusBadge } from '@lending/ui';
import { JsonModal, useAction } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';

export default function Facility({ params }: { params: { id: string } }) {
  const f = useApi<any>(`/admin/facilities/${params.id}`); const act = useAction(() => f.reload()); const can = useCan('facility:manage');
  const [m, setM] = React.useState<{ kind: string; dd?: any } | null>(null);
  if (!f.data) return <Spinner />; const d = f.data;
  return (<><PageHeader title={d.reference} subtitle={`${d.status}${d.expiryDate ? ` · expires ${d.expiryDate}` : ''}`} actions={can && <Button variant="secondary" onClick={() => setM({ kind: 'status' })}>Change status</Button>} />
    {act.banner}
    <div className="grid gap-3 sm:grid-cols-4"><Stat label="Limit" value={formatMoney(d.limitMinor, d.currency)} /><Stat label="Drawn" value={formatMoney(d.drawnMinor, d.currency)} /><Stat label="Reserved" value={formatMoney(d.reservedMinor, d.currency)} hint="Approved drawdowns not yet funded" /><Stat label="Available" value={formatMoney(d.availableMinor, d.currency)} tone={d.availableMinor > 0 ? 'ok' : 'warn'} /></div>
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <Card title="Drawdown requests" padded={false}><DataTable rows={d.drawdowns} empty="None" columns={[{ key: 'createdAt', header: 'Requested', render: (x: any) => fmtDate(x.createdAt) }, { key: 'a', header: 'Amount', align: 'right', render: (x: any) => formatMoney(x.amountMinor, d.currency) }, { key: 's', header: 'Status', render: (x: any) => <StatusBadge status={x.status} /> },
        { key: 'x', header: '', render: (x: any) => can && (x.status === 'REQUESTED' ? <button className="text-xs text-brand-700" onClick={() => setM({ kind: 'decide', dd: x })}>Decide</button> : x.status === 'APPROVED' ? <button className="text-xs text-brand-700" onClick={() => setM({ kind: 'fund', dd: x })}>Link loan</button> : null) }]} /></Card>
      <Card title="Loans drawn" padded={false}><DataTable rows={d.loans} empty="None" columns={[{ key: 'loanNumber', header: 'Loan' }, { key: 'status', header: 'Status', render: (l: any) => <StatusBadge status={l.status} /> }, { key: 'o', header: 'Outstanding', align: 'right', render: (l: any) => formatMoney(l.outstandingPrincipalMinor, d.currency) }]} /></Card>
    </div>
    <JsonModal open={m?.kind === 'decide'} onClose={() => setM(null)} title="Decide drawdown" initial={{ approve: true, note: '' }} onSubmit={(v) => act.run(`/admin/facility-drawdowns/${m!.dd.id}/decision`, v)} />
    <JsonModal open={m?.kind === 'fund'} onClose={() => setM(null)} title="Link originated loan" hint="After originating the loan for this drawdown, link it here so its balance counts against the limit." initial={{ loanId: '' }} onSubmit={(v) => act.run(`/admin/facility-drawdowns/${m!.dd.id}/fund`, v)} />
    <JsonModal open={m?.kind === 'status'} onClose={() => setM(null)} title="Change facility status" hint="ACTIVE | FROZEN | CLOSED (closing needs a zero balance)" initial={{ status: 'FROZEN', reason: '' }} onSubmit={(v) => act.run(`/admin/facilities/${d.id}/status`, v)} /></>);
}
