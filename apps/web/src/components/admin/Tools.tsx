'use client';
import * as React from 'react';
import { api, ApiError } from '@lending/api-client';
import { Alert, Button, ErrorAlert, Modal, Textarea } from '@lending/ui';
import { Plus, Trash2 } from 'lucide-react';

/** Run an API action with error capture; shows two-person "pending approval" results clearly. */
export function useAction(onDone?: () => void) {
  const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false); const [note, setNote] = React.useState<string | null>(null);
  const run = async (path: string, body: any = {}, method: 'POST' | 'PUT' | 'DELETE' = 'POST') => {
    setBusy(true); setErr(null); setNote(null);
    try { const r = await api(path, { method, body: method === 'DELETE' && (body === undefined || (typeof body === 'object' && !Object.keys(body ?? {}).length)) ? undefined : body }); if (r?.pendingApproval) setNote(`Approval requested (${r.approvalRequestId}). A second authorised person must approve it in Approvals; then repeat this action.`); else onDone?.(); return r; }
    catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  const banner = <>{note && <Alert tone="info" onClose={() => setNote(null)}>{note}</Alert>}<ErrorAlert error={err} /></>;
  return { run, busy, err, banner };
}

/* ------------------------------------------------------------------------------------------------------------------------------
 * Structured editor. The same data can be edited three ways and the views stay in sync:
 *   Form  – friendly typed fields generated from the data (text, number, switch, lists, nested groups). No JSON knowledge needed.
 *   Table – flat "setting = value" rows (dot paths), good for scanning and quick changes.
 *   JSON  – raw text for power users and pasting. JSON remains available exactly as before.
 * ---------------------------------------------------------------------------------------------------------------------------- */
type Json = any;
const isObj = (v: Json) => v !== null && typeof v === 'object' && !Array.isArray(v);
const pretty = (k: string) => k.replace(/([A-Z])/g, ' $1').replace(/[_.]/g, ' ').replace(/^\w/, (c) => c.toUpperCase()).trim();
const LONG = /content|body|description|markdown|text|note|reason|message/i;

function flatten(v: Json, prefix = '', out: [string, Json][] = []): [string, Json][] {
  if (isObj(v)) { const ks = Object.keys(v); if (!ks.length && prefix) out.push([prefix, {}]); ks.forEach((k) => flatten(v[k], prefix ? `${prefix}.${k}` : k, out)); }
  else if (Array.isArray(v) && v.every((x) => x === null || typeof x !== 'object')) out.push([prefix, v]);
  else if (Array.isArray(v)) v.forEach((x, i) => flatten(x, `${prefix}[${i}]`, out));
  else out.push([prefix, v]);
  return out;
}
function setPath(root: Json, path: string, val: Json): Json {
  const next = structuredClone(root ?? {}); const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.'); let cur: any = next;
  parts.slice(0, -1).forEach((k) => { cur[k] = cur[k] ?? {}; cur = cur[k]; }); cur[parts[parts.length - 1]] = val; return next;
}
const coerce = (text: string, prev: Json): Json => (typeof prev === 'number' ? (text.trim() === '' || Number.isNaN(Number(text)) ? prev : Number(text)) : typeof prev === 'boolean' ? text === 'true' : prev === null && text === '' ? null : Array.isArray(prev) ? text.split(',').map((x) => x.trim()).filter(Boolean) : text);

function Node({ label, value, onChange, depth = 0 }: { label: string; value: Json; onChange: (v: Json) => void; depth?: number }) {
  const cls = 'block w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-ink-900 shadow-sm ring-1 ring-inset ring-ink-200 focus:ring-2 focus:ring-inset focus:ring-brand-600';
  const Lbl = ({ children }: { children?: React.ReactNode }) => <label className="mb-1 block text-xs font-medium text-ink-600">{label}{children}</label>;
  if (typeof value === 'boolean') return <label className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="h-4 w-4 rounded border-ink-300 text-brand-600" checked={value} onChange={(e) => onChange(e.target.checked)} /><span className="font-medium text-ink-800">{label}</span></label>;
  if (typeof value === 'number') return <div><Lbl /><input className={cls} inputMode="decimal" value={String(value)} onChange={(e) => { const t = e.target.value.replace(/[^\d.\-]/g, ''); onChange(t === '' || t === '-' ? 0 : Number(t)); }} /></div>;
  if (value === null || typeof value === 'string') { const long = typeof value === 'string' && (value.length > 80 || value.includes('\n') || LONG.test(label)); return <div className={long ? 'sm:col-span-2' : ''}><Lbl />{long ? <textarea rows={Math.min(14, Math.max(4, (value ?? '').split('\n').length + 1))} className={`${cls} font-mono text-xs`} value={value ?? ''} onChange={(e) => onChange(e.target.value)} /> : <input className={cls} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' && value === null ? null : e.target.value)} />}</div>; }
  if (Array.isArray(value)) {
    const simple = value.every((x) => x === null || typeof x !== 'object');
    if (simple) return <div className="sm:col-span-2"><Lbl><span className="ml-1 font-normal text-ink-400">(comma separated)</span></Lbl><input className={cls} value={value.join(', ')} onChange={(e) => onChange(e.target.value.split(',').map((x) => (typeof value[0] === 'number' ? Number(x.trim()) : x.trim())).filter((x) => x !== '' && !Number.isNaN(x as any)))} /></div>;
    return <div className="sm:col-span-2"><div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{label}</p><Button size="sm" variant="secondary" onClick={() => onChange([...value, structuredClone(value[value.length - 1] ?? {})])}><Plus className="h-3.5 w-3.5" />Add</Button></div>
      <div className="mt-2 space-y-3">{value.map((item, i) => <div key={i} className="rounded-xl bg-ink-50 p-3 ring-1 ring-inset ring-ink-100"><div className="mb-2 flex justify-end"><button type="button" className="inline-flex items-center gap-1 text-xs text-bad-600" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="h-3 w-3" />Remove</button></div><div className="grid gap-3 sm:grid-cols-2">{isObj(item) ? Object.keys(item).map((k) => <Node key={k} label={pretty(k)} value={item[k]} depth={depth + 1} onChange={(v) => onChange(value.map((x, j) => (j === i ? { ...x, [k]: v } : x)))} />) : <Node label={`Item ${i + 1}`} value={item} onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} />}</div></div>)}{!value.length && <p className="text-xs text-ink-500">Empty.</p>}</div></div>;
  }
  return <fieldset className="sm:col-span-2 rounded-xl p-3 ring-1 ring-inset ring-ink-200"><legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-500">{label}</legend><div className="grid gap-3 sm:grid-cols-2">{Object.keys(value).map((k) => <Node key={k} label={pretty(k)} value={value[k]} depth={depth + 1} onChange={(v) => onChange({ ...value, [k]: v })} />)}</div></fieldset>;
}

export function StructuredEditor({ value, onChange, onParseError }: { value: Json; onChange: (v: Json) => void; onParseError?: (m: string | null) => void }) {
  const [mode, setMode] = React.useState<'form' | 'table' | 'json'>(isObj(value) ? 'form' : 'json');
  const [text, setText] = React.useState(JSON.stringify(value ?? {}, null, 2)); const [bad, setBad] = React.useState<string | null>(null);
  React.useEffect(() => { if (mode !== 'json') setText(JSON.stringify(value ?? {}, null, 2)); }, [value, mode]);
  const edit = (t: string) => { setText(t); try { const v = JSON.parse(t); setBad(null); onParseError?.(null); onChange(v); } catch (e) { const m = 'Invalid JSON: ' + (e as Error).message; setBad(m); onParseError?.(m); } };
  const tabs: ['form' | 'table' | 'json', string][] = [['form', 'Form'], ['table', 'Table'], ['json', 'JSON']];
  const rows = flatten(value ?? {});
  return (<div>
    <div className="mb-3 inline-flex rounded-lg bg-ink-100 p-0.5" role="tablist" aria-label="Editing mode">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={mode === k} disabled={!!bad && k !== 'json'} onClick={() => setMode(k)} className={`rounded-md px-3 py-1 text-xs font-medium ${mode === k ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-600 hover:text-ink-900 disabled:opacity-40'}`}>{l}</button>)}</div>
    {bad && <p className="mb-2 text-xs text-bad-600" role="alert">{bad}</p>}
    {mode === 'form' && (isObj(value) ? <div className="grid max-h-[60vh] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">{Object.keys(value).map((k) => <Node key={k} label={pretty(k)} value={value[k]} onChange={(v) => onChange({ ...value, [k]: v })} />)}</div> : <p className="text-sm text-ink-500">This value is not an object — use the JSON tab.</p>)}
    {mode === 'table' && <div className="max-h-[60vh] overflow-auto rounded-xl ring-1 ring-inset ring-ink-200"><table className="w-full text-sm"><thead className="sticky top-0 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500"><tr><th className="px-3 py-2">Setting</th><th className="px-3 py-2">Value</th></tr></thead><tbody className="divide-y divide-ink-100">{rows.map(([k, v]) => <tr key={k}><td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs text-ink-600">{k}</td><td className="px-3 py-1.5">{typeof v === 'boolean' ? <select className="rounded border border-ink-200 px-2 py-1 text-sm" value={String(v)} onChange={(e) => onChange(setPath(value, k, e.target.value === 'true'))}><option value="true">true</option><option value="false">false</option></select> : isObj(v) ? <span className="text-ink-400">{'{ }'}</span> : <input className="w-full rounded border border-ink-200 px-2 py-1 text-sm" value={Array.isArray(v) ? v.join(', ') : v ?? ''} onChange={(e) => onChange(setPath(value, k, coerce(e.target.value, v)))} />}</td></tr>)}</tbody></table></div>}
    {mode === 'json' && <Textarea rows={20} className="font-mono text-xs" value={text} onChange={(e) => edit(e.target.value)} spellCheck={false} />}
  </div>);
}

/** Drop-in replacement for the old JSON-only dialog: same props, now with Form / Table / JSON views. */
export function JsonModal({ open, onClose, title, initial, onSubmit, hint, submitLabel = 'Save' }: { open: boolean; onClose: () => void; title: string; initial: unknown; onSubmit: (v: any) => Promise<any>; hint?: string; submitLabel?: string }) {
  const [val, setVal] = React.useState<Json>(initial ?? {}); const [err, setErr] = React.useState<string | ApiError | null>(null); const [busy, setBusy] = React.useState(false); const [parseErr, setParseErr] = React.useState<string | null>(null);
  React.useEffect(() => { if (open) { setVal(structuredClone(initial ?? {})); setErr(null); setParseErr(null); } }, [open]); // eslint-disable-line
  const go = async () => { if (parseErr) return setErr(parseErr); setBusy(true); setErr(null); try { const r = await onSubmit(val); if (r !== false) onClose(); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } };
  return <Modal open={open} onClose={onClose} title={title} size="xl" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={go}>{submitLabel}</Button></>}>{hint && <p className="mb-2 text-xs text-ink-500">{hint}</p>}{typeof err === 'string' ? <Alert tone="bad">{err}</Alert> : <ErrorAlert error={err} />}{open && <StructuredEditor value={val} onChange={setVal} onParseError={setParseErr} />}</Modal>;
}

/** Confirmation dialog for destructive admin actions. */
export function ConfirmDialog({ open, onClose, title, children, confirmLabel = 'Delete', onConfirm, reasonRequired }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; confirmLabel?: string; onConfirm: (reason: string) => Promise<any>; reasonRequired?: boolean }) {
  const [busy, setBusy] = React.useState(false); const [err, setErr] = React.useState<ApiError | null>(null); const [reason, setReason] = React.useState('');
  React.useEffect(() => { if (open) { setErr(null); setReason(''); } }, [open]);
  const ok = !reasonRequired || reason.trim().length >= 10;
  return <Modal open={open} onClose={onClose} title={title} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" loading={busy} disabled={!ok} onClick={async () => { setBusy(true); setErr(null); try { await onConfirm(reason.trim()); onClose(); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } }}>{confirmLabel}</Button></>}>
    <div className="space-y-3 text-sm text-ink-700"><ErrorAlert error={err} />{children}{reasonRequired && <label className="block"><span className="text-xs font-medium text-ink-600">Reason (10+ characters)</span><input className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></label>}</div></Modal>;
}