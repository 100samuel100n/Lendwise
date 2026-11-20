'use client';
import * as React from 'react';
import { api, ApiError, formatMoney, fmtDate, useApi } from '@lending/api-client';
import { COLLATERAL_FORMS, COLLATERAL_TYPES, type CField } from '@lending/shared';
import { Alert, Button, Card, ErrorAlert, Field, Input, PageHeader, Select, Spinner, StatusBadge, Textarea } from '@lending/ui';
import { CheckCircle2, ChevronLeft, Gem } from 'lucide-react';
import { CaptureUpload } from '@/components/portal/CameraCapture';

type Dict = Record<string, any>;
const STEPS = ['Asset type', 'Details', 'Photos & documents', 'Review'];
const pretty = (t: string) => t.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** Builds the one-line description shown to staff from the most identifying fields of each asset type. */
function describe(type: string, d: Dict) {
  const pick = (...k: string[]) => k.map((x) => d[x]).filter(Boolean).join(' ').trim();
  const out = type === 'VEHICLE' ? pick('year', 'make', 'model') + (d.registrationNumber ? ` (${d.registrationNumber})` : '') : type.includes('PROPERTY') || type === 'LAND' ? pick('address', 'location') : type === 'EQUIPMENT' || type === 'MACHINERY' ? pick('manufacturer', 'model', 'serialNumber') : type === 'SECURITIES' ? `${d.custodian ?? ''} portfolio` : type === 'SAVINGS' ? `${d.bank ?? ''} ${d.accountType ?? ''}` : type === 'RECEIVABLES' ? `${d.businessName ?? ''} receivables` : d.assetCategory ?? '';
  return (out.trim() || pretty(type)).slice(0, 300);
}

function FieldInput({ f, v, onChange }: { f: CField; v: any; onChange: (x: any) => void }) {
  const id = `cf-${f.name}`;
  return (<Field label={`${f.label}${f.required ? ' *' : ''}`} htmlFor={id} hint={f.hint}>
    {f.type === 'select' ? <Select id={id} value={v ?? ''} placeholder="Select…" options={(f.options ?? []).map((o) => ({ value: o, label: o }))} onChange={(e) => onChange(e.target.value)} />
      : f.type === 'textarea' ? <Textarea id={id} rows={2} value={v ?? ''} onChange={(e) => onChange(e.target.value)} />
      : f.type === 'number' ? <Input id={id} type="number" inputMode="decimal" value={v ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
      : f.type === 'money' ? <Input id={id} type="number" inputMode="decimal" min={0} placeholder="0.00" value={v ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
      : <Input id={id} type={f.type === 'date' ? 'date' : 'text'} placeholder={f.placeholder} value={v ?? ''} onChange={(e) => onChange(e.target.value)} />}
  </Field>);
}

function Declare({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [step, setStep] = React.useState(0); const [type, setType] = React.useState<string>('VEHICLE'); const [d, setD] = React.useState<Dict>({}); const [ev, setEv] = React.useState<Record<string, string>>({});
  const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false); const form = COLLATERAL_FORMS[type];
  const missingFields = form.fields.filter((f) => f.required && (d[f.name] === undefined || String(d[f.name]).trim() === ''));
  const missingEvidence = form.evidence.filter((e) => e.required && !ev[e.key]);
  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      const details = { ...d, evidence: Object.entries(ev).map(([key, documentId]) => ({ key, documentId })) };
      await api('/me/collateral', { body: { type, description: describe(type, d), details, insuranceExpiry: d.insuranceExpiry || undefined } }); onDone();
    } catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  return (
    <Card className="!rounded-2xl" title={<span className="flex items-center gap-2"><Gem className="h-4 w-4 text-brand-600" />Declare an asset</span>} actions={<Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>}>
      <ol className="mb-6 flex gap-2 text-xs">{STEPS.map((s, i) => <li key={s} className={`flex-1 rounded-full px-3 py-1.5 text-center font-medium ring-1 ring-inset ${i === step ? 'bg-brand-600 text-white ring-brand-600' : i < step ? 'bg-ok-50 text-ok-700 ring-ok-600/20' : 'bg-white text-ink-500 ring-ink-200'}`}>{i + 1}. {s}</li>)}</ol>
      <div className="space-y-5"><ErrorAlert error={err} />
        {step === 0 && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{COLLATERAL_TYPES.map((t) => <button key={t} type="button" onClick={() => { setType(t); setD({}); setEv({}); }} className={`rounded-xl p-4 text-left ring-1 ring-inset transition hover:-translate-y-0.5 hover:shadow-md ${type === t ? 'bg-brand-50 ring-2 ring-brand-600' : 'bg-white ring-ink-200'}`}><p className="font-semibold text-ink-900">{COLLATERAL_FORMS[t].label}</p><p className="mt-1 text-xs text-ink-500">{COLLATERAL_FORMS[t].blurb}</p></button>)}</div>}
        {step === 1 && <><p className="text-sm text-ink-600">Tell us about your {form.label.toLowerCase()}. Fields marked * are required.</p><div className="grid gap-4 sm:grid-cols-2">{form.fields.map((f) => <div key={f.name} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}><FieldInput f={f} v={d[f.name]} onChange={(x) => setD({ ...d, [f.name]: x })} /></div>)}</div></>}
        {step === 2 && <><Alert tone="info" title="Clear evidence speeds up valuation">Take photos in good daylight with the whole item in frame. Where we ask for a document, a sharp photo or PDF of the original is fine.</Alert>
          <div className="grid gap-3 md:grid-cols-2">{form.evidence.map((e) => <CaptureUpload key={e.key} uploadId={`cap-${e.key}`} kind={e.kind} mode={e.kind === 'COLLATERAL_PHOTO' ? 'photo' : 'document'} label={`${e.label}${e.required ? ' *' : ''}`} hint={e.hint} existing={ev[e.key] ? { id: ev[e.key], status: 'CLEAN' } : null} onDone={(doc) => setEv({ ...ev, [e.key]: doc.id })} />)}</div></>}
        {step === 3 && <><dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{form.fields.filter((f) => d[f.name] !== undefined && d[f.name] !== '').map((f) => <div key={f.name}><dt className="text-xs font-medium uppercase tracking-wide text-ink-500">{f.label}</dt><dd className="mt-0.5 text-sm text-ink-900">{String(d[f.name])}</dd></div>)}</dl>
          <p className="text-sm text-ink-600">{Object.keys(ev).length} photo/document file(s) attached.</p>
          <Alert tone="warn">Pledging an asset gives the lender a legal claim on it until the loan is repaid. Everything you declare is checked and may be independently valued or inspected. Declaring false information may result in your application being declined.</Alert></>}
        <div className="flex justify-between border-t border-ink-100 pt-4">
          <Button variant="secondary" onClick={() => (step === 0 ? onCancel() : setStep(step - 1))}><ChevronLeft className="h-4 w-4" />{step === 0 ? 'Cancel' : 'Back'}</Button>
          {step < 3 ? <Button onClick={() => setStep(step + 1)} disabled={(step === 1 && missingFields.length > 0) || (step === 2 && missingEvidence.length > 0)}>Continue</Button> : <Button loading={busy} onClick={submit}><CheckCircle2 className="h-4 w-4" />Submit asset for verification</Button>}
        </div>
        {step === 1 && missingFields.length > 0 && <p className="text-xs text-ink-500">Still needed: {missingFields.map((f) => f.label).join(', ')}</p>}
        {step === 2 && missingEvidence.length > 0 && <p className="text-xs text-ink-500">Still needed: {missingEvidence.map((e) => e.label).join(', ')}</p>}
      </div>
    </Card>);
}

export default function Collateral() {
  const q = useApi<any[]>('/me/collateral'); const [adding, setAdding] = React.useState(false);
  return (<><PageHeader title="Assets you offer as security" subtitle="Declare an asset with photos and documents; we verify and value it before it can secure a loan" actions={!adding ? <Button onClick={() => setAdding(true)}>Declare an asset</Button> : undefined} />
    {adding ? <Declare onCancel={() => setAdding(false)} onDone={() => { setAdding(false); q.reload(); }} /> : (
      <div className="space-y-4">
        <Alert tone="info">Pledging an asset gives the lender a legal claim on it until the loan is repaid. Valid insurance is required for property, vehicles, equipment and machinery.</Alert>
        {!q.data ? <Spinner /> : !q.data.length ? <Card className="!rounded-2xl"><div className="py-10 text-center"><Gem className="mx-auto h-8 w-8 text-ink-300" /><p className="mt-3 font-medium text-ink-800">No assets declared yet</p><p className="mx-auto mt-1 max-w-md text-sm text-ink-500">Property, vehicles, equipment, savings, shares and more can secure a loan and often lower your rate.</p><Button className="mt-4" onClick={() => setAdding(true)}>Declare your first asset</Button></div></Card>
          : <div className="grid gap-4 md:grid-cols-2">{q.data.map((a: any) => <Card key={a.id} className="!rounded-2xl"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{pretty(a.type)}</p><p className="mt-1 font-semibold text-ink-900">{a.description}</p></div><StatusBadge status={a.status} /></div>
            <p className="mt-4 text-2xl font-semibold tabular-nums text-ink-900">{a.latestValuation ? formatMoney(a.latestValuation.valueMinor, a.latestValuation.currency) : '—'}</p><p className="text-xs text-ink-500">{a.latestValuation ? `Valued ${fmtDate(a.latestValuation.valuationDate)}` : 'Awaiting independent valuation'}</p></Card>)}</div>}
      </div>)}</>);
}
