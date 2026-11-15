'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { formatMoney } from '@lending/api-client';
import { Button, StatusBadge } from '@lending/ui';
import { ListPage } from '@/components/admin/Page';
import { JsonModal, useAction } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';

export default function Facilities() {
  const router = useRouter(); const can = useCan('facility:manage'); const [open, setOpen] = React.useState(false); const [k, setK] = React.useState(0);
  const act = useAction(() => setK((x) => x + 1));
  return (<>{act.banner}
    <ListPage<any> key={k} title="Credit facilities" subtitle="Limits, drawn balances and live availability (computed from loan balances)" path="/admin/facilities" onRow={(r) => router.push(`/admin/facilities/${r.id}`)} actions={can && <Button onClick={() => setOpen(true)}>New facility</Button>} columns={[
      { key: 'reference', header: 'Reference' }, { key: 'customerId', header: 'Customer', render: (f: any) => f.customerId.slice(0, 8) }, { key: 'limit', header: 'Limit', align: 'right', render: (f: any) => formatMoney(f.limitMinor, f.currency) },
      { key: 'drawn', header: 'Drawn', align: 'right', render: (f: any) => formatMoney(f.drawnMinor, f.currency) }, { key: 'avail', header: 'Available', align: 'right', render: (f: any) => formatMoney(f.availableMinor, f.currency) }, { key: 'status', header: 'Status', render: (f: any) => <StatusBadge status={f.status} /> }]} />
    <JsonModal open={open} onClose={() => setOpen(false)} title="New facility" hint="limitMinor in minor units. The product must be ACTIVE." initial={{ customerId: '', productId: '', currency: 'GBP', limitMinor: 0, expiryDate: '', revolving: true }} onSubmit={async (v) => { if (!v.expiryDate) delete v.expiryDate; return act.run('/admin/facilities', v); }} /></>);
}
