'use client';
import * as React from 'react';
import { api, ApiError } from '@lending/api-client';
import { Button, ErrorAlert, Modal, Textarea, Alert } from '@lending/ui';

/** Run an API action with error capture; shows two-person "pending approval" results clearly. */
export function useAction(onDone?: () => void) {
  const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false); const [note, setNote] = React.useState<string | null>(null);
  const run = async (path: string, body: any = {}, method: 'POST' | 'PUT' | 'DELETE' = 'POST') => {
    setBusy(true); setErr(null); setNote(null);
    try { const r = await api(path, { method, body }); if (r?.pendingApproval) setNote(`Approval requested (${r.approvalRequestId}). A second authorised person must approve it in Approvals; then repeat this action.`); else onDone?.(); return r; }
    catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  const banner = <>{note && <Alert tone="info" onClose={() => setNote(null)}>{note}</Alert>}<ErrorAlert error={err} /></>;
  return { run, busy, err, banner };
}

export function JsonModal({ open, onClose, title, initial, onSubmit, hint }: { open: boolean; onClose: () => void; title: string; initial: unknown; onSubmit: (v: any) => Promise<any>; hint?: string }) {
  const [text, setText] = React.useState(''); const [err, setErr] = React.useState<string | ApiError | null>(null); const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (open) { setText(JSON.stringify(initial ?? {}, null, 2)); setErr(null); } }, [open]); // eslint-disable-line
  const go = async () => { setBusy(true); setErr(null); try { const r = await onSubmit(JSON.parse(text)); if (r !== false) onClose(); } catch (e) { setErr(e instanceof SyntaxError ? 'Invalid JSON: ' + e.message : (e as ApiError)); } finally { setBusy(false); } };
  return <Modal open={open} onClose={onClose} title={title} size="xl" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={go}>Save</Button></>}>{hint && <p className="mb-2 text-xs text-ink-500">{hint}</p>}{typeof err === 'string' ? <Alert tone="bad">{err}</Alert> : <ErrorAlert error={err} />}<Textarea rows={22} className="font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></Modal>;
}
