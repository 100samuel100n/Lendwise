'use client';
import * as React from 'react';
import { api, ApiError, formatMoney, fmtDate, useApi } from '@lending/api-client';
import { COLLATERAL_TYPES } from '@lending/shared';
import { Alert, Button, Card, DataTable, ErrorAlert, Field, Input, PageHeader, Select, StatusBadge } from '@lending/ui';

export default function Collateral() {
  const q = useApi<any[]>('/me/collateral');
  const [f, setF] = React.useState<any>({ type: 'VEHICLE', description: '' }); const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false);
  const add = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(null); try { await api('/me/collateral', { body: { type: f.type, description: f.description, insuranceExpiry: f.insuranceExpiry || undefined } }); setF({ type: 'VEHICLE', description: '' }); q.reload(); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } };
  return (<><PageHeader title="Assets you offer as security" subtitle="Declare an asset; we verify and value it before it can secure a loan" />
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title="Declare an asset"><form onSubmit={add} className="space-y-3"><ErrorAlert error={err} />
        <Field label="Type" htmlFor="ct"><Select id="ct" value={f.type} options={COLLATERAL_TYPES.map((t) => ({ value: t, label: t.replace(/_/g, ' ').toLowerCase() }))} onChange={(e) => setF({ ...f, type: e.target.value })} /></Field>
        <Field label="Description" htmlFor="cd" hint="e.g. 2019 Toyota Hilux, registration…, or the property address"><Input id="cd" required minLength={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Insurance expiry (if insured)" htmlFor="ci"><Input id="ci" type="date" value={f.insuranceExpiry ?? ''} onChange={(e) => setF({ ...f, insuranceExpiry: e.target.value })} /></Field>
        <Button type="submit" loading={busy}>Declare</Button></form></Card>
      <div className="lg:col-span-2"><Card padded={false}><DataTable rows={q.data} empty="No assets declared" columns={[
        { key: 'description', header: 'Asset' }, { key: 'type', header: 'Type', render: (a: any) => a.type.replace(/_/g, ' ').toLowerCase() },
        { key: 'v', header: 'Value', align: 'right', render: (a: any) => (a.latestValuation ? `${formatMoney(a.latestValuation.valueMinor, a.latestValuation.currency)} (${fmtDate(a.latestValuation.valuationDate)})` : 'Not yet valued') },
        { key: 's', header: 'Status', render: (a: any) => <StatusBadge status={a.status} /> }]} /></Card>
        <div className="mt-3"><Alert tone="info">Pledging an asset gives the lender a legal claim on it until the loan is repaid. Valid insurance is required for property, vehicles and equipment.</Alert></div></div>
    </div></>);
}
