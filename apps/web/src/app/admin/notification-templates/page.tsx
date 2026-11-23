'use client';
import * as React from 'react';
import { api, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, PageHeader, StatusBadge } from '@lending/ui';
import { ConfirmDialog, JsonModal, useAction } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';

export default function NotificationTemplates() {
  const t = useApi<any[]>('/admin/notification-templates'); const ev = useApi<any[]>('/admin/notification-templates/events');
  const act = useAction(() => t.reload()); const canW = useCan('template:write'); const canA = useCan('template:approve');
  const [open, setOpen] = React.useState(false); const [prev, setPrev] = React.useState<any>(null); const [edit, setEdit] = React.useState<any>(null); const [del, setDel] = React.useState<any>(null);
  const preview = async (r: any) => { try { setPrev({ ...r, ...(await api('/admin/notification-templates/preview', { body: { event: r.event, subject: r.subject ?? undefined, body: r.body } })) }); } catch (e) { setPrev({ error: (e as Error).message }); } };
  return (<><PageHeader title="Message templates" subtitle="E-mail, SMS and in-app wording. Approved templates override the safe built-in defaults; a different person must approve." actions={canW && <Button onClick={() => setOpen(true)}>New draft</Button>} />
    {act.banner}
    <Alert tone="warn">Allowed placeholders: brand, code, link, reference, dueDate, expiry, effective, what. <b>code</b> and <b>link</b> are only allowed on security messages. Messages must never contain balances, account numbers or decision detail.</Alert>
    <Card padded={false} className="mt-4"><DataTable rows={t.data} empty="No custom templates — the built-in defaults are in use" columns={[
      { key: 'event', header: 'Event' }, { key: 'channel', header: 'Channel' }, { key: 'country', header: 'Country', render: (r: any) => r.country ?? 'all' }, { key: 'language', header: 'Lang' }, { key: 'version', header: 'v' }, { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> },
      { key: 'x', header: '', render: (r: any) => <span className="flex gap-2 text-xs text-brand-700"><button onClick={() => preview(r)}>Preview</button>{canW && r.status === 'DRAFT' && <button onClick={() => act.run(`/admin/notification-templates/${r.id}/submit`)}>Submit</button>}{canA && r.status === 'IN_REVIEW' && <button onClick={() => act.run(`/admin/notification-templates/${r.id}/approve`)}>Approve</button>}{canA && r.status === 'APPROVED' && <button onClick={() => act.run(`/admin/notification-templates/${r.id}/retire`)}>Retire</button>}{canW && <button onClick={() => setEdit(r)}>Edit</button>}{canW && r.status !== 'APPROVED' && <button className="text-bad-600" onClick={() => setDel(r)}>Delete</button>}</span> }]} /></Card>
    <JsonModal open={!!edit} onClose={() => setEdit(null)} title={`Edit ${edit?.event ?? ''} (${edit?.channel ?? ''}) v${edit?.version ?? ''}`} hint={edit && ['APPROVED', 'RETIRED'].includes(edit.status) ? 'Live wording is never changed in place — saving creates a NEW draft version to be approved.' : 'Saving returns it to DRAFT for review.'} initial={edit ? { subject: edit.subject ?? '', body: edit.body } : {}} onSubmit={async (v) => { const r = await api(`/admin/notification-templates/${edit.id}`, { method: 'PUT', body: v }); t.reload(); if (r?.newVersion) window.alert(`Saved as new draft v${r.version}.`); }} />
    <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Delete this template version?" onConfirm={async () => { await api(`/admin/notification-templates/${del.id}`, { method: 'DELETE' }); t.reload(); }}><p>Permanently deletes this version. Messages already sent keep their record in the communication log.</p></ConfirmDialog>
    <JsonModal open={open} onClose={() => setOpen(false)} title="New template draft" hint={`Events: ${(ev.data ?? []).map((e) => e.event).join(', ')}`} initial={{ event: 'PAYMENT_RECEIVED', channel: 'EMAIL', country: null, language: 'en', subject: 'Payment received', body: 'We received your payment. Sign in to view your receipt.' }} onSubmit={(v) => act.run('/admin/notification-templates', v)} />
    <JsonModal open={!!prev} onClose={() => setPrev(null)} title="Preview (sample values)" initial={prev} onSubmit={async () => false} /></>);
}