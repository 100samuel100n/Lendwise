'use client';
import * as React from 'react';
import { api, ApiError, fmtDate, useApi } from '@lending/api-client';
import { CONSENT_PURPOSES, DSR_TYPES } from '@lending/shared';
import { Alert, Button, Card, Checkbox, DataTable, ErrorAlert, Field, PageHeader, Select, StatusBadge, Textarea } from '@lending/ui';

const L: Record<string, string> = { CREDIT_REPORT_ACCESS: 'Access credit reports for my applications', IDENTITY_VERIFICATION: 'Verify my identity', BIOMETRIC_LIVENESS: 'Biometric face comparison', AUTOMATED_DECISIONING: 'Automated decision-making', MARKETING_EMAIL: 'Marketing emails', MARKETING_SMS: 'Marketing text messages', OPEN_BANKING_ACCESS: 'Open-banking data access', DATA_SHARING_PARTNERS: 'Share data with partners', CROSS_BORDER_TRANSFER: 'Transfers of my data outside my country', ELECTRONIC_COMMUNICATIONS: 'Electronic communications' };
const D: Record<string, string> = { ACCESS: 'Get a copy of my data', CORRECTION: 'Correct my data', PORTABILITY: 'Export my data in a portable format', DELETION: 'Delete my data', RESTRICTION: 'Restrict how you use my data', OBJECTION: 'Object to processing', AUTOMATED_DECISION_REVIEW: 'Have a person review an automated decision' };
export default function Privacy() {
  const c = useApi<any>('/me/consents'); const r = useApi<any[]>('/me/privacy/requests');
  const [type, setType] = React.useState('ACCESS'); const [details, setDetails] = React.useState(''); const [err, setErr] = React.useState<ApiError | null>(null); const [msg, setMsg] = React.useState('');
  const state = Object.fromEntries((c.data?.current ?? []).map((x: any) => [x.purpose, x.granted]));
  return (<><PageHeader title="Privacy & data" subtitle="You are in control of how we use your information." />
    <div className="space-y-4"><ErrorAlert error={err} />{msg && <Alert tone="ok" onClose={() => setMsg('')}>{msg}</Alert>}
      <Card title="Your permissions"><div className="space-y-3">{CONSENT_PURPOSES.map((p) => <Checkbox key={p} label={L[p] ?? p} checked={!!state[p]} onChange={async (v) => { try { await api('/me/consents', { body: { purpose: p, granted: v } }); c.reload(); } catch (e) { setErr(e as ApiError); } }} />)}</div><p className="mt-3 text-xs text-ink-500">Withdrawing a permission needed for an open application may mean we cannot continue assessing it.</p></Card>
      <Card title="Make a request about your data"><div className="grid gap-3 sm:grid-cols-2"><Field label="I want to"><Select value={type} options={DSR_TYPES.map((t) => ({ value: t, label: D[t] }))} onChange={(e) => setType(e.target.value)} /></Field><Field label="Details (optional)"><Textarea rows={2} value={details} onChange={(e) => setDetails(e.target.value)} /></Field></div>
        {type === 'DELETION' && <div className="mt-3"><Alert tone="warn" title="Please note">We must keep some records for legally required periods and while you have credit with us. Where we cannot delete, we will restrict use of your data and explain why.</Alert></div>}
        <Button className="mt-3" onClick={async () => { setErr(null); try { await api('/me/privacy/requests', { body: { type, details } }); setMsg('Request received. We will respond within the legal deadline.'); r.reload(); } catch (e) { setErr(e as ApiError); } }}>Submit request</Button></Card>
      <Card title="Your requests" padded={false}><DataTable rows={r.data} empty="No requests" columns={[{ key: 'reference', header: 'Reference' }, { key: 'type', header: 'Type', render: (x: any) => D[x.type] ?? x.type }, { key: 'status', header: 'Status', render: (x: any) => <StatusBadge status={x.status} /> }, { key: 'dueAt', header: 'Respond by', render: (x: any) => fmtDate(x.dueAt) }, { key: 'outcome', header: 'Outcome' }]} /></Card></div></>);
}
