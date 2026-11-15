'use client';
import * as React from 'react';
import { api, ApiError, formatMoney, fmtDate, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, ErrorAlert, Field, Input, Modal, MoneyInput, PageHeader, Spinner, Stat, StatusBadge } from '@lending/ui';

function Facility({ f, onChange }: { f: any; onChange: () => void }) {
  const draws = useApi<any[]>(`/me/facilities/${f.id}/drawdowns`);
  const [open, setOpen] = React.useState(false); const [amount, setAmount] = React.useState<number | undefined>(); const [term, setTerm] = React.useState('12'); const [purpose, setPurpose] = React.useState('');
  const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false);
  const submit = async () => { setBusy(true); setErr(null); try { await api(`/me/facilities/${f.id}/drawdowns`, { body: { amountMinor: amount, termPeriods: Number(term), purpose: purpose || undefined } }); setOpen(false); setAmount(undefined); draws.reload(); onChange(); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } };
  const cancel = async (id: string) => { await api(`/me/drawdowns/${id}`, { method: 'DELETE' }).catch(() => undefined); draws.reload(); onChange(); };
  return (
    <Card title={<span className="flex items-center gap-2">{f.reference} <StatusBadge status={f.status} /></span>} actions={<Button size="sm" disabled={f.availableMinor <= 0} onClick={() => setOpen(true)}>Request a drawdown</Button>}>
      <div className="grid gap-3 sm:grid-cols-4"><Stat label="Limit" value={formatMoney(f.limitMinor, f.currency)} /><Stat label="Drawn" value={formatMoney(f.drawnMinor, f.currency)} /><Stat label="Reserved" value={formatMoney(f.reservedMinor, f.currency)} hint="Approved, not yet paid out" /><Stat label="Available" value={formatMoney(f.availableMinor, f.currency)} tone={f.availableMinor > 0 ? 'ok' : 'warn'} /></div>
      {f.expiryDate && <p className="mt-2 text-xs text-ink-500">Expires {fmtDate(f.expiryDate)}{f.revolving ? ' · repayments restore your available credit' : ''}</p>}
      <div className="mt-4"><DataTable rows={draws.data} empty="No drawdown requests yet" columns={[{ key: 'createdAt', header: 'Requested', render: (d: any) => fmtDate(d.createdAt) }, { key: 'a', header: 'Amount', align: 'right', render: (d: any) => formatMoney(d.amountMinor, f.currency) }, { key: 't', header: 'Term', render: (d: any) => `${d.termPeriods} repayments` }, { key: 's', header: 'Status', render: (d: any) => <StatusBadge status={d.status} /> }, { key: 'x', header: '', render: (d: any) => (d.status === 'REQUESTED' ? <button className="text-xs text-bad-600" onClick={() => cancel(d.id)}>Cancel</button> : null) }]} /></div>
      <Modal open={open} onClose={() => setOpen(false)} title="Request a drawdown" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} disabled={!amount} onClick={submit}>Request</Button></>}>
        <div className="space-y-3"><ErrorAlert error={err} /><Field label={`Amount (up to ${formatMoney(f.availableMinor, f.currency)})`} htmlFor="da"><MoneyInput id="da" currency={f.currency} value={amount} onChange={setAmount} /></Field>
          <Field label="Repayments" htmlFor="dt"><Input id="dt" type="number" min={1} max={600} value={term} onChange={(e) => setTerm(e.target.value)} /></Field>
          <Field label="Purpose (optional)" htmlFor="dp"><Input id="dp" value={purpose} onChange={(e) => setPurpose(e.target.value)} /></Field></div>
      </Modal>
    </Card>
  );
}
export default function Facilities() {
  const q = useApi<any[]>('/me/facilities');
  if (q.loading) return <Spinner />;
  return (<><PageHeader title="Credit lines" subtitle="Committed facilities you can draw on" />
    {!q.data?.length ? <Alert tone="info">You do not have a credit line. If you think you should, contact support.</Alert> : <div className="space-y-4">{q.data.map((f) => <Facility key={f.id} f={f} onChange={q.reload} />)}</div>}</>);
}
