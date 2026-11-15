'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Input, Select, StatusBadge } from '@lending/ui';
import { LOAN_STATUSES } from '@lending/shared';
import { ListPage, maskCur, fmtDate } from '@/components/admin/Page';
export default function Loans() {
  const router = useRouter(); const [status, setStatus] = React.useState(''); const [q, setQ] = React.useState('');
  return <ListPage title="Loans" path="/admin/loans" query={{ status, q }} onRow={(r: any) => router.push(`/admin/loans/${r.id}`)} filters={<><Select className="w-52" value={status} placeholder="All statuses" options={LOAN_STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, ' ').toLowerCase() }))} onChange={(e) => setStatus(e.target.value)} /><Input className="w-56" placeholder="Loan number…" value={q} onChange={(e) => setQ(e.target.value)} /></>}
    columns={[{ key: 'loanNumber', header: 'Loan' }, { key: 'customer', header: 'Customer' }, { key: 'product', header: 'Product' }, { key: 'country', header: 'Country' }, { key: 'o', header: 'Outstanding', align: 'right', render: (r: any) => maskCur(r.outstandingPrincipalMinor, r.currency) }, { key: 'dpd', header: 'DPD' }, { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> }, { key: 'n', header: 'Next due', render: (r: any) => fmtDate(r.nextDueDate) }]} />;
}
