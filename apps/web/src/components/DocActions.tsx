'use client';
import * as React from 'react';
import { ApiError } from '@lending/api-client';
import { Button, ErrorAlert, Modal } from '@lending/ui';
import { Download, Eye, Trash2 } from 'lucide-react';
import { deleteDocument, downloadDocument, viewDocument, type DocScope } from '@/lib/docs';

/**
 * View (opens in the browser) · Download (saves the file) · Delete (permanent, confirmed).
 * Used by the customer portal and the admin console, so both behave the same way.
 */
export function DocActions({ scope, doc, canDelete = true, onDeleted, size = 'sm' }: { scope: DocScope; doc: { id: string; kind?: string }; canDelete?: boolean; onDeleted?: () => void; size?: 'sm' | 'md' }) {
  const [busy, setBusy] = React.useState<'' | 'view' | 'dl' | 'del'>(''); const [err, setErr] = React.useState<ApiError | null>(null); const [confirm, setConfirm] = React.useState(false); const [reason, setReason] = React.useState('');
  const run = async (k: 'view' | 'dl' | 'del', fn: () => Promise<void>) => { setBusy(k); setErr(null); try { await fn(); } catch (e) { setErr(e as ApiError); } finally { setBusy(''); } };
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-1.5">
        <Button size={size} variant="secondary" loading={busy === 'view'} onClick={() => run('view', () => viewDocument(scope, doc.id))}><Eye className="h-3.5 w-3.5" />View</Button>
        <Button size={size} variant="secondary" loading={busy === 'dl'} onClick={() => run('dl', () => downloadDocument(scope, doc.id))}><Download className="h-3.5 w-3.5" />Download</Button>
        {canDelete && <Button size={size} variant="danger" onClick={() => { setErr(null); setConfirm(true); }}><Trash2 className="h-3.5 w-3.5" />Delete</Button>}
      </div>
      {err && !confirm && <div className="max-w-xs text-left"><ErrorAlert error={err} /></div>}
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Delete this file permanently?" footer={<><Button variant="secondary" onClick={() => setConfirm(false)}>Keep it</Button><Button variant="danger" loading={busy === 'del'} onClick={() => run('del', async () => { await deleteDocument(scope, doc.id, reason.trim() || undefined); setConfirm(false); onDeleted?.(); })}>Delete permanently</Button></>}>
        <div className="space-y-3 text-sm text-ink-700">
          <ErrorAlert error={err} />
          <p>This removes the file from our secure storage everywhere, including every stored copy. It cannot be undone{scope === 'admin' ? ' and the deletion is recorded in the audit trail.' : '.'}</p>
          {scope === 'admin' && <label className="block"><span className="text-xs font-medium text-ink-600">Reason (optional)</span><input className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
        </div>
      </Modal>
    </div>
  );
}