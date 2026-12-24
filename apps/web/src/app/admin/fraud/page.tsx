'use client';
import * as React from 'react';
import { useApi } from '@lending/api-client';
import { Button, Card, DataTable, Field, Modal, PageHeader, Select, StatusBadge, Textarea } from '@lending/ui';
import { useAction } from '@/components/admin/Tools';
import { fmtDateTime } from '@/components/admin/Page';
export default function Fraud() {
  const a = useApi<any[]>('/admin/fraud/alerts'); const [sel, setSel] = React.useState<any>(null); const [r, setR] = React.useState<any>({ outcome: 'FALSE_POSITIVE', note: '' }); const act = useAction(() => { setSel(null); a.reload(); });
  return (<><PageHeader title="Fraud alerts" subtitle="Duplicate-identity, device/IP velocity, document reuse and consistency signals. Duplicates are found with blind indexes — no clear identifiers are decrypted." />
    <Card padded={false}><DataTable rows={a.data} empty="No open alerts" onRowClick={setSel} columns={[{ key: 'score', header: 'Score' }, { key: 'band', header: 'Band', render: (x: any) => <StatusBadge status={x.band} /> }, { key: 'rules', header: 'Triggered rules', render: (x: any) => x.ruleHits.map((h: any) => h.id).join(', ') }, { key: 'status', header: 'Status', render: (x: any) => <StatusBadge status={x.status} /> }, { key: 'createdAt', header: 'Raised', render: (x: any) => fmtDateTime(x.createdAt) }]} /></Card>
    <Modal open={!!sel} onClose={() => setSel(null)} title="Resolve alert" footer={<Button loading={act.busy} onClick={() => act.run(`/admin/fraud/alerts/${sel.id}/resolve`, r)}>Record</Button>}>{sel && <div className="space-y-3">{act.banner}<ul className="text-sm">{sel.ruleHits.map((h: any) => <li key={h.id}>• {h.label} (+{h.weight})</li>)}</ul><Field label="Outcome"><Select value={r.outcome} options={[{ value: 'FALSE_POSITIVE', label: 'False positive' }, { value: 'CONFIRMED', label: 'Confirmed fraud' }]} onChange={(e) => setR({ ...r, outcome: e.target.value })} /></Field><Field label="Findings"><Textarea value={r.note} onChange={(e) => setR({ ...r, note: e.target.value })} /></Field></div>}</Modal></>);
}
