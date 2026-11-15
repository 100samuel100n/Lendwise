'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Checkbox, StatusBadge } from '@lending/ui';
import { ListPage, maskCur } from '@/components/admin/Page';
export default function Queue() {
  const router = useRouter(); const [mine, setMine] = React.useState(false);
  return <ListPage title="Underwriting queue" subtitle="Cases routed to you by delegation of authority." path="/admin/underwriting/queue" query={{ mine: mine ? 'true' : undefined }} onRow={(r: any) => router.push(`/admin/applications/${r.applicationId}`)} filters={<Checkbox label="Assigned to me" checked={mine} onChange={setMine} />}
    columns={[{ key: 'reference', header: 'Reference' }, { key: 'applicant', header: 'Applicant' }, { key: 'product', header: 'Product' }, { key: 'amount', header: 'Amount', align: 'right', render: (r: any) => maskCur(r.amountMinor, r.currency) }, { key: 'requiredRole', header: 'Authority', render: (r: any) => (r.requiredRole ?? '').replace(/_/g, ' ').toLowerCase() }, { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> }, { key: 'flags', header: 'Flags', render: (r: any) => r.flags?.join(', ') || '—' }]} />;
}
