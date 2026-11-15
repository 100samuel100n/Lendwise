'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Input, Select, StatusBadge } from '@lending/ui';
import { APPLICATION_STATUSES } from '@lending/shared';
import { ListPage, maskCur, fmtDate } from '@/components/admin/Page';

export default function Applications() {
  const router = useRouter(); const [status, setStatus] = React.useState(''); const [q, setQ] = React.useState('');
  return <ListPage title="Applications" path="/admin/applications" query={{ status, q }} onRow={(r: any) => router.push(`/admin/applications/${r.id}`)}
    filters={<><Select className="w-56" value={status} placeholder="All statuses" options={APPLICATION_STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, ' ').toLowerCase() }))} onChange={(e) => setStatus(e.target.value)} /><Input className="w-64" placeholder="Search reference…" value={q} onChange={(e) => setQ(e.target.value)} /></>}
    columns={[{ key: 'reference', header: 'Reference' }, { key: 'applicant', header: 'Applicant' }, { key: 'product', header: 'Product' }, { key: 'country', header: 'Country' }, { key: 'amount', header: 'Amount', align: 'right', render: (r: any) => maskCur(r.amountMinor, r.currency) }, { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> }, { key: 'flags', header: 'Flags', render: (r: any) => (r.flags?.length ? <span className="text-xs text-warn-700">{r.flags.join(', ')}</span> : '—') }, { key: 'submittedAt', header: 'Submitted', render: (r: any) => fmtDate(r.submittedAt) }]} />;
}
