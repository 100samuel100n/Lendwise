'use client';
import * as React from 'react';
import { api, ApiError, fmtDateTime, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, ErrorAlert, Field, JsonView, KV, PageHeader, Spinner, StatusBadge, Textarea } from '@lending/ui';
import { useCan } from '@/lib/admin/auth';

export default function VerificationCase({ params }: { params: { id: string } }) {
  const c = useApi<any>(`/admin/verification/${params.id}`); const can = useCan('verification:decide');
  const [notes, setNotes] = React.useState(''); const [err, setErr] = React.useState<ApiError | null>(null);
  if (!c.data) return <Spinner />; const v = c.data; const ev = v.evidence ?? {};
  const decide = async (decision: string) => { setErr(null); try { await api(`/admin/verification/${v.id}/decision`, { body: { decision, notes } }); c.reload(); } catch (e) { setErr(e as ApiError); } };
  return (<><PageHeader title={`Verification ${v.reference}`} subtitle={`${v.type} · ${v.country}`} />
    <div className="grid gap-4 lg:grid-cols-3"><Card title="Outcome"><KV items={[['Status', <StatusBadge key="s" status={v.status} />], ['Source', v.source], ['Confidence', v.identityConfidence], ['Document inspection', ev.inspection], ['Authoritative source', ev.authoritative], ['Liveness', ev.liveness], ['MRZ extraction', ev.extractionDone ? 'done' : 'not available']]} />
      {ev.requireAuthoritative && <Alert tone="warn" title="Authoritative source required">This market does not allow manual review alone to verify identity.</Alert>}</Card>
      <Card title="Review" className="lg:col-span-2">{['REQUIRES_MANUAL_REVIEW', 'PENDING'].includes(v.status) ? <div className="space-y-3"><ErrorAlert error={err} /><p className="text-sm text-ink-600">Compare the document images (Applications → Documents) with the declared details and the checks below. Record your rationale.</p><Field label="Rationale"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>{can ? <div className="flex gap-2"><Button onClick={() => decide('VERIFIED')}>Verify</Button><Button variant="danger" onClick={() => decide('REJECTED')}>Reject</Button></div> : <p className="text-sm text-ink-500">You do not have decision authority.</p>}</div> : <p className="text-sm text-ink-600">Decided {fmtDateTime(v.decidedAt)}{v.rejectionReason ? ` — ${v.rejectionReason}` : ''}</p>}</Card></div>
    <Card title="Event log" className="mt-4" padded={false}><DataTable dense rows={v.events} columns={[{ key: 'createdAt', header: 'When', render: (e: any) => fmtDateTime(e.createdAt) }, { key: 'kind', header: 'Event' }, { key: 'actorType', header: 'By' }, { key: 'detail', header: 'Detail', render: (e: any) => <span className="line-clamp-2 max-w-xl text-xs">{e.detail ? JSON.stringify(e.detail) : ''}</span> }]} /></Card></>);
}
