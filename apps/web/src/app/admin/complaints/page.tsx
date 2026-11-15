'use client';
import * as React from 'react';
import { api, fmtDate, useApi } from '@lending/api-client';
import { Alert, Badge, Button, Card, DataTable, Field, Modal, PageHeader, Stat, StatusBadge, Textarea } from '@lending/ui';
import { useAction } from '@/components/admin/Tools';
export default function Complaints() {
  const q = useApi<any[]>('/admin/complaints'); const ins = useApi<any>('/admin/complaints/insights'); const [sel, setSel] = React.useState<any>(null); const [r, setR] = React.useState<any>({ resolution: '', rootCause: '' }); const act = useAction(() => { setSel(null); q.reload(); });
  return (<><PageHeader title="Complaints" subtitle="Acknowledgement and resolution clocks come from each market's approved complaint process." />
    <div className="mb-4 grid gap-3 sm:grid-cols-3"><Stat label="Overdue" value={ins.data?.overdue ?? 0} tone={(ins.data?.overdue ?? 0) > 0 ? 'bad' : 'ok'} /><Stat label="Open" value={q.data?.length ?? 0} /></div>
    <Card padded={false}><DataTable rows={q.data} empty="No open complaints" onRowClick={setSel} columns={[{ key: 'reference', header: 'Ref' }, { key: 'category', header: 'Category' }, { key: 'country', header: 'Country' }, { key: 'status', header: 'Status', render: (c: any) => <StatusBadge status={c.status} /> }, { key: 'v', header: '', render: (c: any) => c.vulnerable ? <Badge tone="info">vulnerable</Badge> : '' }, { key: 'due', header: 'Resolve by', render: (c: any) => <span className={c.resolveOverdue ? 'font-semibold text-bad-600' : ''}>{fmtDate(c.resolveDueAt)}</span> }]} /></Card>
    <Modal open={!!sel} onClose={() => setSel(null)} size="lg" title={sel?.reference ?? ''} footer={sel && <div className="flex gap-2"><Button variant="secondary" onClick={() => act.run(`/admin/complaints/${sel.id}/actions`, { action: 'ACKNOWLEDGE' })}>Acknowledge</Button><Button variant="secondary" onClick={() => act.run(`/admin/complaints/${sel.id}/actions`, { action: 'ESCALATE' })}>Escalate</Button><Button onClick={() => act.run(`/admin/complaints/${sel.id}/actions`, { action: 'RESOLVE', ...r })}>Resolve</Button></div>}>{sel && <div className="space-y-3">{act.banner}<p className="whitespace-pre-wrap text-sm">{sel.description}</p><Field label="Resolution (sent to customer)"><Textarea value={r.resolution} onChange={(e) => setR({ ...r, resolution: e.target.value })} /></Field><Field label="Root cause"><Textarea rows={2} value={r.rootCause} onChange={(e) => setR({ ...r, rootCause: e.target.value })} /></Field></div>}</Modal></>);
}
void api; void Alert;
