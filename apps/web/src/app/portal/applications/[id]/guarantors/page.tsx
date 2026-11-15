'use client';
import * as React from 'react';
import Link from 'next/link';
import { api, ApiError, formatMoney, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, ErrorAlert, Field, Input, MoneyInput, PageHeader, StatusBadge } from '@lending/ui';

export default function Guarantors({ params }: { params: { id: string } }) {
  const list = useApi<any[]>(`/me/applications/${params.id}/guarantors`); const app = useApi<any>(`/me/applications/${params.id}`);
  const cur = app.data?.currency ?? 'USD';
  const [f, setF] = React.useState<any>({ fullName: '', email: '', relationship: '' }); const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false);
  const invite = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(null); try { await api(`/me/applications/${params.id}/guarantors`, { body: { ...f, relationship: f.relationship || undefined, guaranteeLimitMinor: f.limit || undefined } }); setF({ fullName: '', email: '', relationship: '' }); list.reload(); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } };
  const remove = async (id: string) => { await api(`/me/guarantors/${id}`, { method: 'DELETE' }).catch(() => undefined); list.reload(); };
  return (
    <>
      <PageHeader title="Guarantors" subtitle="People who agree to repay if you cannot" actions={<Link href={`/portal/applications/${params.id}`} className="text-sm text-brand-700">Back to application</Link>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Invite a guarantor"><form onSubmit={invite} className="space-y-3"><ErrorAlert error={err} />
          <Field label="Full name" htmlFor="gn"><Input id="gn" required value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
          <Field label="Email address" htmlFor="ge" hint="They must sign in with this address to accept."><Input id="ge" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Relationship (optional)" htmlFor="gr"><Input id="gr" value={f.relationship} onChange={(e) => setF({ ...f, relationship: e.target.value })} /></Field>
          <Field label="Guarantee limit (optional)" htmlFor="gl" hint="Leave blank for the full amount."><MoneyInput id="gl" currency={cur} value={f.limit} onChange={(m) => setF({ ...f, limit: m })} /></Field>
          <Button type="submit" loading={busy}>Send invitation</Button></form></Card>
        <Card title="Invited" padded={false}><DataTable rows={list.data} empty="No guarantors yet" columns={[
          { key: 'fullName', header: 'Name' }, { key: 'status', header: 'Status', render: (g: any) => <StatusBadge status={g.status} /> },
          { key: 'lim', header: 'Limit', align: 'right', render: (g: any) => (g.guaranteeLimitMinor ? formatMoney(g.guaranteeLimitMinor, cur) : 'Full') },
          { key: 'x', header: '', render: (g: any) => (['INVITED', 'CONSENTED'].includes(g.status) ? <button className="text-xs text-bad-600" onClick={() => remove(g.id)}>Remove</button> : null) }]} /></Card>
      </div>
      <div className="mt-4"><Alert tone="info">Guarantor invitations expire after 14 days. Each guarantor is identity-checked before your application can be approved.</Alert></div>
    </>
  );
}
