'use client';
import Link from 'next/link';
import { useApi, formatMoney, fmtDate } from '@lending/api-client';
import { Button, Card, DataTable, PageHeader, StatusBadge } from '@lending/ui';
export default function Applications() {
  const { data } = useApi<any[]>('/me/applications');
  return (
    <>
      <PageHeader title="Applications" actions={<Link href="/portal/apply"><Button>New application</Button></Link>} />
      <Card padded={false}><DataTable rows={data} empty="You have no applications yet" columns={[
        { key: 'reference', header: 'Reference' }, { key: 'product', header: 'Loan' },
        { key: 'amount', header: 'Amount', align: 'right', render: (a) => formatMoney(a.amountMinor, a.currency) },
        { key: 'status', header: 'Status', render: (a) => <><StatusBadge status={a.status} /><span className="ml-2 text-xs text-ink-500">{a.customerStatus}</span></> },
        { key: 'submittedAt', header: 'Submitted', render: (a) => fmtDate(a.submittedAt) },
        { key: 'go', header: '', render: (a) => <Link className="text-brand-700" href={`/portal/applications/${a.id}`}>{a.status === 'DRAFT' ? 'Continue' : 'View'}</Link> }]} /></Card>
    </>
  );
}
