'use client';
import { useApi } from '@lending/api-client';
import { Card, Empty, ErrorAlert, PageHeader, Spinner } from '@lending/ui';
import { BankLink, type BankLinkRequest } from '@/components/portal/BankLink';

export default function ConnectBankPage() {
  const requests = useApi<BankLinkRequest[]>('/me/bank-link-requests');
  const next = requests.data?.[0]; // one at a time; the next appears after this one is completed
  return (
    <>
      <PageHeader title="Connect your bank" subtitle="Available when our team asks you to connect an account." />
      {requests.error ? <ErrorAlert error={requests.error} /> : !requests.data ? <Spinner /> : next ? <BankLink key={next.requestId} request={next} />
        : <Card><Empty title="Nothing to connect right now" hint="If we need your bank details for an application, we will notify you and it will appear here." /></Card>}
    </>
  );
}
