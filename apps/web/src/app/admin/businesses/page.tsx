'use client';
import { useRouter } from 'next/navigation';
import { StatusBadge } from '@lending/ui';
import { ListPage } from '@/components/admin/Page';

export default function Businesses() {
  const router = useRouter();
  return <ListPage<any> title="Business verification (KYB / UBO)" subtitle="Registered businesses, their directors and beneficial owners" path="/admin/businesses" onRow={(r) => router.push(`/admin/businesses/${r.id}`)} columns={[
    { key: 'legalName', header: 'Business' }, { key: 'registrationNumber', header: 'Registration no.' }, { key: 'country', header: 'Country' }, { key: 'members', header: 'People' }, { key: 'applications', header: 'Applications' }, { key: 'kybStatus', header: 'KYB', render: (b: any) => <StatusBadge status={b.kybStatus} /> }]} />;
}
