'use client';
import * as React from 'react';
import Link from 'next/link';
import { api, ApiError, fmtDate, useApi } from '@lending/api-client';
import { Alert, Button, Card, Checkbox, DataTable, ErrorAlert, Field, PageHeader, Select, StatusBadge, Textarea } from '@lending/ui';

export default function Support() {
  const list = useApi<any[]>('/me/complaints');
  const [f, setF] = React.useState<any>({ category: 'SERVICE' }); const [err, setErr] = React.useState<ApiError | null>(null); const [ok, setOk] = React.useState<any>(null);
  return (<><PageHeader title="Help & complaints" subtitle="We want to put things right." />
    <div className="space-y-4"><Alert tone="info">For questions, use <Link className="underline" href="/portal/messages">secure messages</Link>. If you are struggling to repay, open your loan and choose “Struggling to pay?”.</Alert>
      <Card title="Make a complaint"><ErrorAlert error={err} />{ok && <Alert tone="ok" title={`Complaint ${ok.reference} received`}>We will acknowledge it by {fmtDate(ok.acknowledgeBy)} and respond by {fmtDate(ok.resolveBy)}.</Alert>}
        <div className="mt-3 space-y-3"><Field label="About"><Select value={f.category} options={[['PRODUCT', 'A product'], ['SERVICE', 'Our service'], ['FEES_AND_CHARGES', 'Fees and charges'], ['COLLECTIONS_CONDUCT', 'How we contacted you about payments'], ['PRIVACY', 'My data or privacy'], ['DISCRIMINATION', 'Unfair treatment'], ['FRAUD_OR_SCAM', 'Fraud or a scam'], ['OTHER', 'Something else']].map(([value, label]) => ({ value, label }))} onChange={(e) => setF({ ...f, category: e.target.value })} /></Field>
          <Field label="What happened?"><Textarea rows={5} value={f.description ?? ''} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <Checkbox label="I need extra support or adjustments in how you communicate with me" checked={!!f.vulnerable} onChange={(v) => setF({ ...f, vulnerable: v })} />
          <Button disabled={(f.description ?? '').length < 10} onClick={async () => { setErr(null); try { setOk(await api('/me/complaints', { body: f })); list.reload(); setF({ category: 'SERVICE' }); } catch (e) { setErr(e as ApiError); } }}>Submit complaint</Button></div></Card>
      <Card title="Your complaints" padded={false}><DataTable rows={list.data} empty="No complaints" columns={[{ key: 'reference', header: 'Reference' }, { key: 'category', header: 'About' }, { key: 'status', header: 'Status', render: (c: any) => <StatusBadge status={c.status} /> }, { key: 'resolveDueAt', header: 'Respond by', render: (c: any) => fmtDate(c.resolveDueAt) }, { key: 'resolution', header: 'Outcome' }]} /></Card></div></>);
}
