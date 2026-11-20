'use client';
import * as React from 'react';
import { api, ApiError, fmtDateTime, useApi } from '@lending/api-client';
import { Alert, Button, Card, ErrorAlert, Field, Input, PageHeader, Spinner, Textarea } from '@lending/ui';
import { CreditCard, FileText, FolderLock, LifeBuoy, MessageSquarePlus, Landmark } from 'lucide-react';
import { useRealtime } from '@/lib/portal/realtime';

/** You never need a "contact": every message you start goes to our support team's shared inbox. These shortcuts just pre-fill the subject. */
const TOPICS: [string, string, any][] = [['My application', 'Question about my application', FileText], ['My loan', 'Question about my loan', Landmark], ['Payments', 'Question about a payment', CreditCard], ['Documents', 'Help with my documents', FolderLock], ['Something else', 'General question', LifeBuoy]];

export default function Messages() {
  const threads = useApi<any[]>('/me/messages'); const [sel, setSel] = React.useState<string | null>(null);
  const thread = useApi<any>(sel ? `/me/messages/${sel}` : null, [sel]);
  const [body, setBody] = React.useState(''); const [subject, setSubject] = React.useState(''); const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false);
  useRealtime({ message_received: () => { threads.reload(); thread.reload(); } });
  const send = async () => { setErr(null); setBusy(true); try { const m = await api('/me/messages', { body: { body, threadId: sel ?? undefined, subject: sel ? undefined : subject || 'Message' } }); setBody(''); setSubject(''); await threads.reload(); if (!sel) setSel(m.threadId); else thread.reload(); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } };
  const empty = threads.data && !threads.data.length;
  return (<><PageHeader title="Secure messages" subtitle="Talk to our support team privately. We only email or text you to say there is a new message." />
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="!rounded-2xl" title="Conversations" padded={false} actions={<Button size="sm" variant="secondary" onClick={() => { setSel(null); setSubject(''); }}><MessageSquarePlus className="h-4 w-4" />New</Button>}>
        {!threads.data ? <Spinner /> : <ul className="divide-y divide-ink-100">{threads.data.map((t) => <li key={t.id}><button className={`w-full px-4 py-3 text-left transition hover:bg-ink-50 ${sel === t.id ? 'bg-brand-50' : ''}`} onClick={() => setSel(t.id)}><p className="text-sm font-medium text-ink-900">{t.subject}</p><p className="truncate text-xs text-ink-500">{t.messages[0]?.body}</p></button></li>)}
          {empty && <li className="p-5 text-sm text-ink-500"><p className="font-medium text-ink-700">No conversations yet</p><p className="mt-1">Start one with the form — our team replies here.</p></li>}</ul>}
      </Card>
      <Card className="!rounded-2xl lg:col-span-2" title={sel ? thread.data?.subject ?? '…' : 'Message our support team'}>
        <div className="space-y-4"><ErrorAlert error={err} />
          {sel && thread.data?.messages.map((m: any) => <div key={m.id} className={`max-w-[85%] rounded-2xl p-3 text-sm ${m.senderType === 'CUSTOMER' ? 'ml-auto rounded-br-sm bg-brand-600 text-white' : 'rounded-bl-sm bg-ink-100 text-ink-900'}`}><p className="whitespace-pre-wrap">{m.body}</p><p className={`mt-1 text-[11px] ${m.senderType === 'CUSTOMER' ? 'text-brand-100' : 'text-ink-500'}`}>{m.senderType === 'CUSTOMER' ? 'You' : 'Support'} · {fmtDateTime(m.createdAt)}</p></div>)}
          {!sel && <><p className="text-sm text-ink-600">What do you need help with?</p><div className="flex flex-wrap gap-2">{TOPICS.map(([label, subj, Icon]) => { const on = subject === subj; return <button key={label} type="button" onClick={() => setSubject(subj)} className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset transition ${on ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-ink-700 ring-ink-200 hover:bg-ink-50'}`}><Icon className="h-4 w-4" />{label}</button>; })}</div>
            <Field label="Subject"><Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Question about my application" /></Field></>}
          <Alert tone="warn">Do not send passwords, one-time codes or full account numbers in messages.</Alert>
          <Field label="Message"><Textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} /></Field><Button loading={busy} disabled={!body.trim()} onClick={send}>Send message</Button></div>
      </Card></div></>);
}
