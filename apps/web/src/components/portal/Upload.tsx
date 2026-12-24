'use client';
import * as React from 'react';
import { Upload as UpIcon, CheckCircle2 } from 'lucide-react';
import { api, ApiError } from '@lending/api-client';
import { Button, ErrorAlert, StatusBadge } from '@lending/ui';
import { deleteDocument, viewDocument } from '@/lib/docs';

export function UploadBox({ kind, label, applicationId, existing, onDone, onRemoved, capture, hint }: { kind: string; label: string; applicationId?: string; existing?: { id: string; status: string }; onDone: (doc: { id: string; kind: string }) => void; onRemoved?: () => void; capture?: 'user' | 'environment'; hint?: string }) {
  const ref = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false); const [err, setErr] = React.useState<ApiError | null>(null);
  const pick = async (f?: File) => {
    if (!f) return; setErr(null);
    if (f.size > 15 * 1024 * 1024) return setErr(new ApiError('FILE_TOO_LARGE', 'Files must be under 15 MB', 413));
    setBusy(true);
    try { const fd = new FormData(); fd.append('file', f); fd.append('kind', kind); if (applicationId) fd.append('applicationId', applicationId); if (existing) fd.append('replaces', existing.id); onDone(await api('/me/documents', { form: fd })); }
    catch (e) { setErr(e as ApiError); } finally { setBusy(false); if (ref.current) ref.current.value = ''; }
  };
  return (
    <div className="rounded-lg border border-dashed border-ink-300 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <div><p className="text-sm font-medium text-ink-900">{label}</p>{hint && <p className="text-xs text-ink-500">{hint}</p>}{existing && <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ok-700"><CheckCircle2 className="h-3.5 w-3.5" />Uploaded <StatusBadge status={existing.status} />{!['GOVERNMENT_ID_FRONT', 'GOVERNMENT_ID_BACK', 'SELFIE_LIVENESS', 'SELFIE_LIVENESS_VIDEO'].includes(kind) && <><button type="button" className="text-brand-700 underline" onClick={() => viewDocument('me', existing.id).catch((e) => setErr(e))}>View</button><button type="button" className="text-bad-600 underline" onClick={async () => { if (!window.confirm('Delete this file permanently?')) return; try { await deleteDocument('me', existing.id); onRemoved?.(); } catch (e) { setErr(e as ApiError); } }}>Delete</button></>}</p>}</div>
        <div><input ref={ref} type="file" accept="application/pdf,image/jpeg,image/png" capture={capture} className="sr-only" id={`up-${kind}`} onChange={(e) => pick(e.target.files?.[0])} />
          <label htmlFor={`up-${kind}`}><Button type="button" variant="secondary" size="sm" loading={busy} onClick={() => ref.current?.click()}><UpIcon className="h-4 w-4" />{existing ? 'Replace' : 'Upload'}</Button></label></div>
      </div>
      <p className="mt-2 text-xs text-ink-500">PDF, JPEG or PNG, up to 15 MB. Files are scanned for malware and encrypted on arrival.</p>
      <div className="mt-2"><ErrorAlert error={err} /></div>
    </div>
  );
}