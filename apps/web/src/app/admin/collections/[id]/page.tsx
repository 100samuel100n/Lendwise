'use client';
import * as React from 'react';
import { formatMoney, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, Field, Input, KV, PageHeader, Select, Spinner, StatusBadge, Textarea } from '@lending/ui';
import { useAction } from '@/components/admin/Tools';
import { fmtDateTime } from '@/components/admin/Page';
export default function Case({ params }: { params: { id: string } }) {
  const c = useApi<any>(`/admin/collections/cases/${params.id}`); const act = useAction(() => c.reload()); const [a, setA] = React.useState<any>({ kind: 'CALL', channel: 'PHONE', outcome: '', detail: '' });
  if (!c.data) return <Spinner />; const d = c.data; const cp = d.contactPermitted;
  return (<><PageHeader title={`${d.loan.loanNumber} — collections`} subtitle={`DPD ${d.dpd} · arrears ${formatMoney(d.arrearsMinor, d.loan.currency)} · stage ${d.stage}`} />
    {cp.allowed ? <Alert tone="ok" title="Contact currently permitted">Within the approved contact window and limits.</Alert> : <Alert tone="bad" title="Contact NOT permitted right now">{cp.reasons.map((r: string) => <p key={r}>• {r}</p>)}</Alert>}
    <div className="mt-4 grid gap-4 lg:grid-cols-3"><Card title="Log action / contact" className="lg:col-span-1"><div className="space-y-3">{act.banner}<Field label="Type"><Select value={a.kind} options={['CALL', 'SMS', 'EMAIL', 'LETTER', 'REMINDER', 'NOTE'].map((v) => ({ value: v, label: v.toLowerCase() }))} onChange={(e) => setA({ ...a, kind: e.target.value, channel: e.target.value })} /></Field><Field label="Outcome"><Input value={a.outcome} onChange={(e) => setA({ ...a, outcome: e.target.value })} /></Field><Field label="Notes"><Textarea value={a.detail} onChange={(e) => setA({ ...a, detail: e.target.value })} /></Field><Button loading={act.busy} onClick={() => act.run(`/admin/collections/cases/${d.id}/actions`, a)}>Record</Button><Button variant="secondary" onClick={() => act.run(`/admin/collections/cases/${d.id}/arrangements`, { kind: 'PROMISE_TO_PAY', plan: { note: a.detail } })}>Promise to pay</Button></div></Card>
      <Card title="History" className="lg:col-span-2" padded={false}><DataTable dense rows={d.actions} empty="No actions" columns={[{ key: 'createdAt', header: 'When', render: (x: any) => fmtDateTime(x.createdAt) }, { key: 'kind', header: 'Type' }, { key: 'outcome', header: 'Outcome', render: (x: any) => (x.outcome === 'BLOCKED' ? <StatusBadge status="REJECTED" /> : x.outcome) }, { key: 'detail', header: 'Notes' }]} /></Card></div></>);
}
