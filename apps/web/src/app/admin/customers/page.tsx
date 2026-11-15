'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { api, useApi } from '@lending/api-client';
import { Card, DataTable, Input, PageHeader, StatusBadge } from '@lending/ui';
export default function Customers() {
  const router = useRouter(); const [q, setQ] = React.useState(''); const { data } = useApi<any[]>(q.trim().length >= 3 ? `/admin/customers?q=${encodeURIComponent(q.trim())}` : null, [q]);
  return (<><PageHeader title="Customers" subtitle="Search by email, surname, application reference or loan number (minimum 3 characters). Every record view is audited." /><Input autoFocus className="mb-4 max-w-md" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} /><Card padded={false}>{q.trim().length < 3 ? <p className="p-6 text-sm text-ink-500">Type at least 3 characters.</p> : <DataTable rows={data} onRowClick={(r: any) => router.push(`/admin/customers/${r.id}`)} columns={[{ key: 'name', header: 'Name' }, { key: 'email', header: 'Email (masked)' }, { key: 'country', header: 'Country' }, { key: 'identityStatus', header: 'Identity', render: (r: any) => <StatusBadge status={r.identityStatus} /> }, { key: 'vulnerable', header: '', render: (r: any) => (r.vulnerable ? <span className="text-xs text-brand-700">vulnerable</span> : '') }]} />}</Card></>);
}
void api;
