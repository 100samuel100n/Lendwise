'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, useApi } from '@lending/api-client';
import { Alert, Button, Card, ErrorAlert, Spinner, StatusBadge } from '@lending/ui';
import { Markdown } from '@/components/portal/Markdown';

const LABEL: Record<string, string> = { LOAN_OFFER_LETTER: 'Your offer', APR_DISCLOSURE: 'Cost of credit', REPAYMENT_SCHEDULE: 'Repayment schedule', LOAN_AGREEMENT: 'Loan agreement' };
export default function Offer({ params }: { params: { id: string } }) {
  const router = useRouter();
  const offer = useApi<any>(`/me/applications/${params.id}/offer`);
  const [open, setOpen] = React.useState<string | null>(null); const [doc, setDoc] = React.useState<any>(null);
  const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false); const [read, setRead] = React.useState<Record<string, boolean>>({});
  if (!offer.data) return <Spinner />;
  const docs: any[] = offer.data.documents; const agreement = docs.find((d) => d.type === 'LOAN_AGREEMENT');
  const view = async (d: any) => { setOpen(d.id); setDoc(await api(`/me/agreements/${d.id}`)); await api(`/me/agreements/${d.id}/acknowledge`, { body: {} }); setRead({ ...read, [d.id]: true }); offer.reload(); };
  const allRead = docs.every((d) => read[d.id] || d.acknowledgedAt);
  const accept = async () => {
    setBusy(true); setErr(null);
    try { const s = await api(`/me/agreements/${agreement.id}/sign`, { body: { method: 'CLICKWRAP_STEP_UP' } }); await api(`/me/applications/${params.id}/offer/accept`, { body: { signatureId: s.signatureId } }); router.push(`/portal/applications/${params.id}`); }
    catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4"><h1 className="text-xl font-semibold">Your loan offer</h1>
      {offer.data.status !== 'OFFER_ISSUED' && <Alert tone="info">Offer status: <StatusBadge status={offer.data.status} /></Alert>}
      {offer.data.expiresAt && offer.data.status === 'OFFER_ISSUED' && <Alert tone="warn">This offer is valid until {new Date(offer.data.expiresAt).toLocaleDateString()}. Take your time to read everything.</Alert>}
      <ErrorAlert error={err} />
      <div className="grid gap-3 sm:grid-cols-2">{docs.map((d) => <Card key={d.id}><div className="flex items-center justify-between"><div><p className="font-medium">{LABEL[d.type] ?? d.type}</p><p className="text-xs text-ink-500">{d.acknowledgedAt || read[d.id] ? 'Read' : 'Not yet read'} · <StatusBadge status={d.status} /></p></div><Button variant="secondary" size="sm" onClick={() => view(d)}>Read</Button></div></Card>)}</div>
      {doc && open && <Card title={LABEL[doc.type] ?? doc.type}><div className="max-h-[28rem] overflow-auto"><Markdown text={doc.markdown} /></div></Card>}
      {offer.data.status === 'OFFER_ISSUED' && <Card><Alert tone="info" title="Before you accept">Read all four documents. By accepting you enter a legally binding agreement. Depending on your country you may have a cooling-off right, described in the agreement. You will be asked for an extra security confirmation.</Alert>
        <div className="mt-4 flex gap-3"><Button loading={busy} disabled={!allRead} onClick={accept}>Accept and sign</Button><Button variant="secondary" onClick={async () => { await api(`/me/applications/${params.id}/offer/decline`, { body: {} }); router.push('/portal/applications'); }}>Decline offer</Button></div></Card>}
    </div>
  );
}
