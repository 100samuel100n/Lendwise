'use client';
import * as React from 'react';
import { useApi, fmtDate } from '@lending/api-client';
import { Alert, Button, Card, DataTable, KV, PageHeader, Spinner, StatusBadge } from '@lending/ui';
import { JsonModal, useAction } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';

export default function Business({ params }: { params: { id: string } }) {
  const b = useApi<any>(`/admin/businesses/${params.id}`); const act = useAction(() => b.reload()); const can = useCan('business:verify');
  const [m, setM] = React.useState<{ kind: string; member?: any } | null>(null);
  if (!b.data) return <Spinner />; const d = b.data;
  return (<><PageHeader title={d.legalName} subtitle={`${d.registrationNumber} · ${d.country}`} actions={can && <><Button variant="secondary" onClick={() => act.run(`/admin/businesses/${d.id}/kyb/start`)}>Start KYB</Button><Button onClick={() => setM({ kind: 'decide' })}>Record decision</Button></>} />
    {act.banner}
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Company"><KV items={[['Legal form', d.legalForm ?? '—'], ['Incorporated', fmtDate(d.incorporationDate)], ['Industry', d.industry ?? '—'], ['KYB status', <StatusBadge key="s" status={d.kybStatus} />]]} /></Card>
      <Card title="Automated checklist"><ul className="space-y-1.5 text-sm">{d.review.checks.map((c: any) => <li key={c.key} className="flex items-start gap-2"><span className={c.ok ? 'text-ok-600' : 'text-bad-600'} aria-hidden>{c.ok ? '✔' : '✖'}</span><span>{c.detail}<span className="sr-only">{c.ok ? ' — passed' : ' — failed'}</span></span></li>)}</ul>
        <p className="mt-3 text-xs text-ink-500">Undeclared ownership: {d.review.undeclaredOwnershipPct}%. The checklist informs the decision; it does not make it.</p></Card>
      <div className="lg:col-span-2"><Card title="Directors, owners and control persons" padded={false}><DataTable rows={d.members} columns={[
        { key: 'name', header: 'Person', render: (x: any) => x.name || x.invitedEmail || '—' }, { key: 'role', header: 'Role', render: (x: any) => x.role.replace(/_/g, ' ').toLowerCase() },
        { key: 'own', header: 'Ownership', render: (x: any) => (x.ownershipPct !== null ? `${x.ownershipPct}%` : '—') }, { key: 'cp', header: 'Control', render: (x: any) => (x.isControlPerson ? 'Yes' : '') },
        { key: 'link', header: 'Account', render: (x: any) => (x.linked ? 'Linked' : 'Not linked') }, { key: 'v', header: 'Verification', render: (x: any) => <StatusBadge status={x.verificationStatus} /> },
        { key: 'x', header: '', render: (x: any) => can && <button className="text-xs text-brand-700" onClick={() => setM({ kind: 'member', member: x })}>Decide</button> }]} /></Card></div>
    </div>
    <JsonModal open={m?.kind === 'decide'} onClose={() => setM(null)} title="Record KYB decision" hint="VERIFIED is refused while the checklist has failing items." initial={{ decision: 'VERIFIED', reason: '' }} onSubmit={(v) => act.run(`/admin/businesses/${d.id}/kyb/decision`, v)} />
    <JsonModal open={m?.kind === 'member'} onClose={() => setM(null)} title="Verify person" hint="The person must have an account linked to be VERIFIED." initial={{ decision: 'VERIFIED', reason: '' }} onSubmit={(v) => act.run(`/admin/business-members/${m!.member.id}/decision`, v)} />
    {d.review.canVerify ? <div className="mt-4"><Alert tone="ok">All automated checks pass.</Alert></div> : <div className="mt-4"><Alert tone="warn">Some checks are failing — see the checklist.</Alert></div>}</>);
}
