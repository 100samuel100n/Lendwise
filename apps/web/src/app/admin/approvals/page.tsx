'use client';
import { useApi, fmtDateTime } from '@lending/api-client';
import { Alert, Button, Card, DataTable, JsonView, PageHeader } from '@lending/ui';
import { useAction } from '@/components/admin/Tools';
export default function Approvals() {
  const p = useApi<any[]>('/admin/approvals/pending'); const act = useAction(() => p.reload());
  return (<><PageHeader title="Approvals inbox" subtitle="Two-person rule: requests from colleagues that need your independent approval. You can never approve your own." />{act.banner}
    <Card padded={false}><DataTable rows={p.data} empty="Nothing waiting for you" columns={[{ key: 'action', header: 'Action', render: (r: any) => r.action.replace(/_/g, ' ').toLowerCase() }, { key: 'resourceType', header: 'Resource' }, { key: 'createdAt', header: 'Requested', render: (r: any) => fmtDateTime(r.createdAt) }, { key: 'expiresAt', header: 'Expires', render: (r: any) => fmtDateTime(r.expiresAt) }, { key: 'payload', header: 'Details', render: (r: any) => <JsonView value={r.payload} maxHeight={90} /> }, { key: 'a', header: '', render: (r: any) => <div className="flex gap-1"><Button size="sm" onClick={() => act.run(`/admin/approvals/${r.id}/decision`, { approve: true })}>Approve</Button><Button size="sm" variant="danger" onClick={() => act.run(`/admin/approvals/${r.id}/decision`, { approve: false })}>Reject</Button></div> }]} /></Card>
    <div className="mt-4"><Alert tone="info">Approval is bound to the exact request payload, expires, and can be used once by the requester.</Alert></div></>);
}
