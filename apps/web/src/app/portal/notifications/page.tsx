'use client';
import { api, fmtDateTime, useApi } from '@lending/api-client';
import { Badge, Button, Card, Empty, PageHeader, Spinner } from '@lending/ui';
export default function Notifications() {
  const n = useApi<any[]>('/me/notifications');
  return (<><PageHeader title="Notifications" actions={<Button variant="secondary" onClick={async () => { await api('/me/notifications/read-all', { body: {} }); n.reload(); }}>Mark all read</Button>} />
    <Card padded={false}>{!n.data ? <Spinner /> : !n.data.length ? <Empty title="No notifications" /> : <ul className="divide-y divide-ink-100">{n.data.map((x) => <li key={x.id} className="flex items-start gap-3 px-5 py-3 text-sm">{!x.readAt && <Badge tone="info">New</Badge>}<div className="flex-1"><p className="font-medium">{x.title}</p><p className="text-ink-600">{x.body}</p></div><span className="text-xs text-ink-500">{fmtDateTime(x.createdAt)}</span></li>)}</ul>}</Card></>);
}
