'use client';
import * as React from 'react';
import Link from 'next/link';
import { api, fmtDateTime, useApi } from '@lending/api-client';
import { Alert, Badge, Button, Card, Field, PageHeader, Spinner, StatusBadge, Textarea } from '@lending/ui';
import { ExternalLink, Inbox, MailOpen, ShieldCheck } from 'lucide-react';
import { useCan } from '@/lib/admin/auth';

const initials = (n?: string) => (n ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('') || '?';

export default function Messages() {
  const inbox = useApi<any[]>('/admin/messages'); const [sel, setSel] = React.useState<string | null>(null); const t = useApi<any>(sel ? `/admin/messages/${sel}` : null, [sel]); const [body, setBody] = React.useState('');
  const canDecide = useCan('verification:decide'); const [busy, setBusy] = React.useState(false); const [note, setNote] = React.useState('');
  React.useEffect(() => { const i = setInterval(() => inbox.reload(), 30000); return () => clearInterval(i); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const th = t.data; const wv = th?.identityWaiver;
  const decide = async (grant: boolean) => { setBusy(true); try { await api(`/admin/applications/${th.applicationId}/identity-waiver`, { body: { grant, note: note || undefined } }); setNote(''); await t.reload(); } finally { setBusy(false); } };
  return (<>
    <PageHeader title="Secure messages" subtitle="Opening a thread is audited. Never ask customers for passwords or one-time codes." />
    <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
      <Card title={<span className="flex items-center gap-2"><Inbox className="h-4 w-4 text-brand-700" />Inbox{inbox.data ? <Badge>{inbox.data.length}</Badge> : null}</span>} padded={false}>
        {!inbox.data ? <Spinner /> : <ul className="max-h-[70vh] divide-y divide-ink-100 overflow-auto">
          {inbox.data.map((x) => (
            <li key={x.id}><button className={`flex w-full gap-3 px-4 py-3.5 text-left transition hover:bg-brand-50/50 ${sel === x.id ? 'bg-brand-50' : ''}`} onClick={() => setSel(x.id)}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-800 text-xs font-semibold text-white">{initials(x.customer?.name)}</span>
              <span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-2"><span className="truncate text-sm font-semibold text-ink-900">{x.customer?.name ?? 'Unknown customer'}</span><span className="shrink-0 text-[11px] text-ink-400">{fmtDateTime(x.updatedAt)}</span></span>
                <span className="block truncate text-xs font-medium text-brand-700">{x.subject}</span>
                <span className="block truncate text-xs text-ink-500">{x.messages[0]?.body}</span>
                {x.application && <span className="mt-1 inline-block rounded-md bg-ink-100 px-1.5 py-0.5 text-[10px] font-medium text-ink-600">{x.application.reference}</span>}</span>
            </button></li>))}
          {!inbox.data.length && <li className="p-8 text-center text-sm text-ink-500"><MailOpen className="mx-auto mb-2 h-6 w-6 text-ink-300" />No open conversations.</li>}
        </ul>}
      </Card>
      <Card padded={false}>
        {!th ? <div className="grid min-h-[320px] place-items-center p-10 text-center text-sm text-ink-500"><div><MailOpen className="mx-auto mb-2 h-7 w-7 text-ink-300" />{sel ? 'Loading conversation…' : 'Select a conversation to read and reply.'}</div></div> : (<>
          <header className="border-b border-ink-100 bg-gradient-to-r from-ink-50 to-white px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-800 text-sm font-semibold text-white">{initials(th.customer?.name)}</span>
                <div><p className="font-display text-lg font-semibold leading-tight text-ink-900">{th.customer?.name ?? 'Unknown customer'}</p><p className="text-xs text-ink-500">{th.customer?.email}{th.customer?.country ? ` · ${th.customer.country}` : ''}</p></div></div>
              <div className="flex items-center gap-2">{th.customer?.identityStatus && <StatusBadge status={th.customer.identityStatus} />}{th.customer && <Link href={`/admin/customers/${th.customer.id}`} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-200 hover:bg-brand-50">Open customer<ExternalLink className="h-3 w-3" /></Link>}</div>
            </div>
            <p className="mt-3 text-sm font-medium text-ink-800">{th.subject}</p>
            {th.application && <p className="mt-0.5 text-xs text-ink-500">Application <Link className="font-medium text-brand-700 hover:underline" href={`/admin/applications/${th.application.id}`}>{th.application.reference}</Link> · <StatusBadge status={th.application.status} /></p>}
          </header>
          <div className="space-y-4 p-5">
            {th.applicationId && wv && canDecide && (
              <div className="rounded-2xl bg-brand-50/70 p-4 ring-1 ring-inset ring-brand-200">
                <p className="flex items-center gap-2 text-sm font-semibold text-brand-900"><ShieldCheck className="h-4 w-4" />Second identity document {wv.status === 'GRANTED' ? 'waived' : wv.status === 'DECLINED' ? 'declined' : 'requested to be waived'}</p>
                {wv.reason && <p className="mt-1 text-sm text-ink-700">“{wv.reason}”</p>}
                {wv.status !== 'GRANTED' && <div className="mt-3 flex flex-wrap items-center gap-2"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the audit trail" className="min-w-[14rem] flex-1 rounded-lg border-0 bg-white px-3 py-2 text-sm ring-1 ring-inset ring-ink-300 focus:ring-2 focus:ring-brand-600" /><Button size="sm" loading={busy} onClick={() => decide(true)}>Allow one document</Button>{wv.status !== 'DECLINED' && <Button size="sm" variant="secondary" loading={busy} onClick={() => decide(false)}>Decline</Button>}</div>}
                {wv.status === 'GRANTED' && <p className="mt-1 text-xs text-ink-500">The customer can continue with one document. The facial check is still required.</p>}
              </div>)}
            {th.messages.map((m: any) => <div key={m.id} className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm shadow-sm ${m.senderType === 'STAFF' ? 'ml-auto rounded-br-md bg-gradient-to-br from-brand-600 to-brand-800 text-white' : 'rounded-bl-md bg-ink-100 text-ink-900'}`}><p className="whitespace-pre-wrap">{m.body}</p><p className={`mt-1 text-[11px] ${m.senderType === 'STAFF' ? 'text-brand-100' : 'text-ink-500'}`}>{m.senderType === 'STAFF' ? 'You / team' : th.customer?.name ?? 'Customer'} · {fmtDateTime(m.createdAt)}</p></div>)}
            <Field label="Reply"><Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a reply…" /></Field>
            <div className="flex gap-2"><Button disabled={!body.trim()} onClick={async () => { await api(`/admin/messages/${sel}/reply`, { body: { body } }); setBody(''); t.reload(); }}>Send reply</Button><Button variant="secondary" onClick={async () => { await api(`/admin/messages/${sel}/close`, { body: {} }); setSel(null); inbox.reload(); }}>Close conversation</Button></div>
          </div></>)}
      </Card>
    </div>
    <div className="mt-4"><Alert tone="info">Email/SMS to the customer only says there is a new secure message.</Alert></div></>);
}