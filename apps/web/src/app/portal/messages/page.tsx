'use client';
import * as React from 'react';
import { api, ApiError, fmtDateTime, useApi } from '@lending/api-client';
import { Alert, Button, Card, ErrorAlert, Field, Input, PageHeader, Spinner, Textarea } from '@lending/ui';
import { useRealtime } from '@/lib/portal/realtime';

export default function Messages() {
  const threads = useApi<any[]>('/me/messages'); const [sel, setSel] = React.useState<string | null>(null);
  const thread = useApi<any>(sel ? `/me/messages/${sel}` : null, [sel]);
  const [body, setBody] = React.useState(''); const [subject, setSubject] = React.useState(''); const [err, setErr] = React.useState<ApiError | null>(null);
  useRealtime({ message_received: () => { threads.reload(); thread.reload(); } });
  const send = async () => { setErr(null); try { const m = await api('/me/messages', { body: { body, threadId: sel ?? undefined, subject: sel ? undefined : subject || 'Message' } }); setBody(''); setSubject(''); await threads.reload(); if (!sel) setSel(m.threadId); else thread.reload(); } catch (e) { setErr(e as ApiError); } };
  return (<><PageHeader title="Secure messages" subtitle="Messages stay in your secure portal. We only email or text you to say there is a new message." />
    <div className="grid gap-4 lg:grid-cols-3"><Card title="Conversations" padded={false} actions={<Button size="sm" variant="secondary" onClick={() => setSel(null)}>New</Button>}>{!threads.data ? <Spinner /> : <ul className="divide-y divide-ink-100">{threads.data.map((t) => <li key={t.id}><button className={`w-full px-4 py-3 text-left hover:bg-ink-50 ${sel === t.id ? 'bg-ink-50' : ''}`} onClick={() => setSel(t.id)}><p className="text-sm font-medium">{t.subject}</p><p className="truncate text-xs text-ink-500">{t.messages[0]?.body}</p></button></li>)}{!threads.data.length && <li className="p-4 text-sm text-ink-500">No conversations yet.</li>}</ul>}</Card>
      <Card title={sel ? thread.data?.subject ?? '…' : 'New message'} className="lg:col-span-2"><div className="space-y-3"><ErrorAlert error={err} />{sel && thread.data?.messages.map((m: any) => <div key={m.id} className={`max-w-[80%] rounded-lg p-3 text-sm ${m.senderType === 'CUSTOMER' ? 'ml-auto bg-brand-50' : 'bg-ink-100'}`}><p className="whitespace-pre-wrap">{m.body}</p><p className="mt-1 text-[11px] text-ink-500">{m.senderType === 'CUSTOMER' ? 'You' : 'Support'} · {fmtDateTime(m.createdAt)}</p></div>)}
        {!sel && <Field label="Subject"><Input value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>}
        <Alert tone="warn">Do not send passwords, one-time codes or full account numbers in messages.</Alert>
        <Field label="Message"><Textarea value={body} onChange={(e) => setBody(e.target.value)} /></Field><Button disabled={!body.trim()} onClick={send}>Send</Button></div></Card></div></>);
}
