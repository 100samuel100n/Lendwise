'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Select, StatusBadge } from '@lending/ui';
import { ListPage, fmtDateTime } from '@/components/admin/Page';
export default function Verification() {
  const router = useRouter(); const [status, setStatus] = React.useState('REQUIRES_MANUAL_REVIEW');
  return <ListPage title="Verification queue" subtitle="Cases needing human review. Document inspection ≠ authoritative verification." path="/admin/verification/queue" query={{ status }} onRow={(r: any) => router.push(`/admin/verification/${r.id}`)} filters={<Select className="w-64" value={status} options={['REQUIRES_MANUAL_REVIEW', 'PENDING', 'VERIFIED', 'REJECTED'].map((s) => ({ value: s, label: s.replace(/_/g, ' ').toLowerCase() }))} onChange={(e) => setStatus(e.target.value)} />}
    columns={[{ key: 'reference', header: 'Case' }, { key: 'type', header: 'Type' }, { key: 'country', header: 'Country' }, { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> }, { key: 'source', header: 'Source' }, { key: 'identityConfidence', header: 'Confidence' }, { key: 'createdAt', header: 'Opened', render: (r: any) => fmtDateTime(r.createdAt) }]} />;
}
