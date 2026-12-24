'use client';
import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { api, ApiError, formatMoney, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, ErrorAlert, PageHeader, Spinner, StatusBadge } from '@lending/ui';

/** Someone asked you to guarantee their loan: review what you are being asked to sign up to, then accept or decline. */
function Invite({ token, onDone }: { token: string; onDone: () => void }) {
  const inv = useApi<any>(`/me/guarantee-invite?token=${encodeURIComponent(token)}`);
  const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false); const [done, setDone] = React.useState('');
  const act = async (kind: 'accept' | 'decline') => { setBusy(true); setErr(null); try { await api(`/me/guarantee-invite/${kind}`, { body: { token } }); setDone(kind === 'accept' ? 'Thank you — you have agreed to act as guarantor. We will contact you to verify your identity.' : 'You have declined.'); onDone(); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } };
  if (inv.loading) return <Spinner />;
  if (inv.error) return <ErrorAlert error={inv.error} />;
  if (done) return <Alert tone="ok">{done}</Alert>;
  const d = inv.data;
  return (
    <Card title="You have been asked to be a guarantor">
      <ErrorAlert error={err} />
      <p className="text-sm text-ink-700">Application <b>{d.applicationReference}</b> for <b>{formatMoney(d.amountMinor, d.currency)}</b> over {d.termPeriods} repayments{d.guaranteeLimitMinor ? <>; your guarantee would be limited to <b>{formatMoney(d.guaranteeLimitMinor, d.currency)}</b></> : null}.</p>
      <Alert tone="warn" title="Understand the commitment">If the borrower cannot repay, you may be legally responsible for the amount guaranteed. Only agree if you understand this and can afford it. You can take independent advice first.</Alert>
      <div className="mt-4 flex gap-3"><Button loading={busy} onClick={() => act('accept')}>I understand — agree</Button><Button variant="secondary" disabled={busy} onClick={() => act('decline')}>Decline</Button></div>
    </Card>
  );
}

function Page() {
  const token = useSearchParams().get('token');
  const mine = useApi<any[]>('/me/guarantees');
  return (
    <>
      <PageHeader title="Guarantees" subtitle="Loans you have been asked to guarantee" />
      <div className="space-y-4">
        {token && <Invite token={token} onDone={() => mine.reload()} />}
        <Card padded={false}><DataTable rows={mine.data} empty="You are not a guarantor on any loan" columns={[
          { key: 'ref', header: 'Application', render: (g: any) => g.application.reference },
          { key: 'amt', header: 'Loan amount', align: 'right', render: (g: any) => formatMoney(g.application.amountMinor, g.application.currency) },
          { key: 'lim', header: 'Your limit', align: 'right', render: (g: any) => (g.guaranteeLimitMinor ? formatMoney(g.guaranteeLimitMinor, g.application.currency) : 'Full') },
          { key: 'status', header: 'Status', render: (g: any) => <StatusBadge status={g.status} /> }]} /></Card>
      </div>
    </>
  );
}
export default function GuaranteePage() { return <React.Suspense fallback={<Spinner />}><Page /></React.Suspense>; }
