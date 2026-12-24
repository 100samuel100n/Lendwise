'use client';
import * as React from 'react';
import { api, useApi } from '@lending/api-client';
import { Alert, Button, Card, Input, PageHeader } from '@lending/ui';
import { ListPage, fmtDateTime } from '@/components/admin/Page';
import { useCan } from '@/lib/admin/auth';
export default function Audit() {
  const [event, setEvent] = React.useState(''); const [cust, setCust] = React.useState(''); const [v, setV] = React.useState<any>(null); const canV = useCan('audit:verify');
  return (<><ListPage title="Audit log" subtitle="Append-only and hash-chained. Viewing this log is itself audited." path="/admin/audit/events" query={{ event, customerId: cust }} actions={canV && <Button variant="secondary" onClick={async () => setV(await api('/admin/audit/verify-chain?limit=20000'))}>Verify hash chain</Button>}
    filters={<><Input className="w-64" placeholder="Event e.g. IDENTIFIER_REVEALED" value={event} onChange={(e) => setEvent(e.target.value)} /><Input className="w-72" placeholder="Customer id" value={cust} onChange={(e) => setCust(e.target.value)} /></>}
    columns={[{ key: 'seq', header: '#' }, { key: 'ts', header: 'Time', render: (r: any) => fmtDateTime(r.ts) }, { key: 'event', header: 'Event' }, { key: 'actor', header: 'Actor', render: (r: any) => `${r.actorType} ${r.actorId?.slice(0, 8) ?? ''}` }, { key: 'resource', header: 'Resource', render: (r: any) => `${r.resource} ${r.resourceId?.slice(0, 8) ?? ''}` }, { key: 'action', header: 'Action' }, { key: 'result', header: 'Result' }]} />
    {v && <div className="mt-4"><Alert tone={v.ok ? 'ok' : 'bad'} title={v.ok ? `Chain intact — ${v.checked} events verified` : `CHAIN BROKEN at #${v.brokenAtSeq}: ${v.reason}`} /></div>}</>);
}
void Card; void useApi;
