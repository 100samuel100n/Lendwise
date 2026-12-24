'use client';
import { useRouter } from 'next/navigation';
import { useApi, formatMoney, fmtDate } from '@lending/api-client';
import { Card, DataTable, PageHeader, StatusBadge } from '@lending/ui';
export default function Loans() {
  const router = useRouter();
  const { data } = useApi<any[]>('/me/loans');
  return (<><PageHeader title="My loans" /><Card padded={false}><DataTable rows={data} empty="You do not have any loans yet" onRowClick={(l: any) => router.push(`/portal/loans/${l.id}`)} columns={[
    { key: 'loanNumber', header: 'Loan' }, { key: 'product', header: 'Product' }, { key: 'out', header: 'Outstanding', align: 'right', render: (l) => formatMoney(l.outstandingPrincipalMinor, l.currency) },
    { key: 'next', header: 'Next payment', render: (l) => (l.nextDueDate ? `${formatMoney(l.nextDueAmountMinor, l.currency)} on ${fmtDate(l.nextDueDate)}` : '—') }, { key: 'status', header: 'Status', render: (l) => <StatusBadge status={l.status} /> }]} /></Card></>);
}
