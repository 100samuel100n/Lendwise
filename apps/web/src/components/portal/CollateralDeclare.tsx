'use client';
import * as React from 'react';
import { api, ApiError } from '@lending/api-client';
import { COLLATERAL_FORMS, COLLATERAL_TYPES, type CField } from '@lending/shared';
import { Alert, Button, Card, ErrorAlert, Field, Input, Select, Textarea, inferRule, checkValue, getRule, type InputRule } from '@lending/ui';
import { CheckCircle2, ChevronLeft, Gem } from 'lucide-react';
import { CaptureUpload } from '@/components/portal/CameraCapture';

const pretty = (t: string) => t.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
const STEPS = ['Asset type', 'Details', 'Photos & documents', 'Review'];

type Dict = Record<string, any>;

/** Builds the one-line description shown to staff from the most identifying fields of each asset type. */
function describe(type: string, d: Dict) {
  const pick = (...k: string[]) => k.map((x) => d[x]).filter(Boolean).join(' ').trim();
  const out = type === 'VEHICLE' ? pick('year', 'make', 'model') + (d.registrationNumber ? ` (${d.registrationNumber})` : '') : type.includes('PROPERTY') || type === 'LAND' ? pick('address', 'location') : type === 'EQUIPMENT' || type === 'MACHINERY' ? pick('manufacturer', 'model', 'serialNumber') : type === 'SECURITIES' ? `${d.custodian ?? ''} portfolio` : type === 'SAVINGS' ? `${d.bank ?? ''} ${d.accountType ?? ''}` : type === 'RECEIVABLES' ? `${d.businessName ?? ''} receivables` : d.assetCategory ?? '';
  return (out.trim() || pretty(type)).slice(0, 300);
}

const AMOUNT: InputRule = { id: 'amount', inputMode: 'decimal', allowedChar: /[\d.]/, maxLength: 15, parse: (t) => { const c = t.replace(/[^\d.]/g, ''); const [i = '', ...f] = c.split('.'); const ii = i.replace(/^0+(?=\d)/, '').slice(0, 12); return f.length ? `${ii}.${f.join('').slice(0, 2)}` : ii; } };
const QTY: InputRule = { id: 'qty', inputMode: 'numeric', allowedChar: /\d/, maxLength: 9, parse: (t) => t.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 9) };
const COLLATERAL_RULES: Record<string, string> = { registrationNumber: 'plate', plateNumber: 'plate', vin: 'vin', chassisNumber: 'vin', serialNumber: 'serial', policyNumber: 'reference', titleNumber: 'reference', parcelNumber: 'reference', yearBuilt: 'year', year: 'year', yearOfManufacture: 'year', insurer: 'businessName', make: 'businessName', model: 'reference', manufacturer: 'businessName', businessName: 'businessName', custodian: 'businessName', bank: 'businessName', coOwners: 'name', address: 'address', location: 'address' };
/** One rule per collateral field: explicit table → inferred from the name → by field type. Used for masking while typing AND for validation. */
const ruleOf = (f: CField): InputRule | undefined => getRule(COLLATERAL_RULES[f.name] ?? inferRule(f.name, f.type)) ?? (f.type === 'money' ? AMOUNT : f.type === 'number' ? QTY : f.type === 'text' || f.type === undefined ? getRule('text') : undefined);
const fieldError = (f: CField, v: any): string | null => {
  if (f.type === 'date' && v) { if (f.name.toLowerCase().includes('expiry') && String(v) < new Date().toISOString().slice(0, 10)) return 'This date has already passed'; return null; }
  if (f.type === 'select') return null;
  return checkValue(ruleOf(f), v, { required: f.required, label: f.label });
};

function FieldInput({ f, v, onChange, showErr }: { f: CField; v: any; onChange: (x: any) => void; showErr?: boolean }) {
  const id = `cf-${f.name}`; const [touched, setTouched] = React.useState(false); const err = touched || showErr ? fieldError(f, v) : null; const rule = ruleOf(f);
  const common = { id, onBlur: () => setTouched(true), 'aria-invalid': err ? true : undefined } as const;
  return (<Field label={`${f.label}${f.required ? ' *' : ''}`} htmlFor={id} hint={f.hint ?? rule?.hint} error={err ?? undefined}>
    {f.type === 'select' ? <Select {...common} value={v ?? ''} placeholder="Select…" options={(f.options ?? []).map((o) => ({ value: o, label: o }))} onChange={(e) => onChange(e.target.value)} />
      : f.type === 'textarea' ? <Textarea {...common} rows={2} maxLength={500} value={v ?? ''} onChange={(e) => onChange(e.target.value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''))} />
      : f.type === 'number' || f.type === 'money' ? <Input {...common} rule={rule} value={v ?? ''} placeholder={f.type === 'money' ? '0.00' : f.placeholder} onValueChange={(c) => onChange(c === '' ? '' : Number(c))} />
      : f.type === 'date' ? <Input {...common} type="date" min={f.name.toLowerCase().includes('expiry') ? new Date().toISOString().slice(0, 10) : undefined} max={f.name.toLowerCase().includes('expiry') ? '9999-12-31' : new Date().toISOString().slice(0, 10)} value={v ?? ''} onChange={(e) => onChange(e.target.value)} />
      : <Input {...common} rule={rule} value={v ?? ''} placeholder={f.placeholder} onValueChange={(c) => onChange(c)} />}
  </Field>);
}

/** Guided form to declare one asset (type → details → photos/documents → review). Used by the Collateral page and by the application's Security step. */
export function CollateralDeclare({ onDone, onCancel, allowedTypes, preferredTypes }: { onDone: (asset: any) => void; onCancel: () => void; allowedTypes?: string[]; preferredTypes?: string[] }) {
  const types = (COLLATERAL_TYPES as readonly string[]).filter((t) => !allowedTypes?.length || allowedTypes.includes(t));
  const [step, setStep] = React.useState(0); const [type, setType] = React.useState<string>(types[0] ?? 'VEHICLE'); const [d, setD] = React.useState<Dict>({}); const [ev, setEv] = React.useState<Record<string, string>>({});
  const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false); const [showErr, setShowErr] = React.useState(false); const form = COLLATERAL_FORMS[type];
  const missingFields = form.fields.filter((f) => !!fieldError(f, d[f.name]));
  const missingEvidence = form.evidence.filter((e) => e.required && !ev[e.key]);
  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      const details = { ...d, evidence: Object.entries(ev).map(([key, documentId]) => ({ key, documentId })) };
      const asset = await api('/me/collateral', { body: { type, description: describe(type, d), details, insuranceExpiry: d.insuranceExpiry || undefined } }); onDone(asset);
    } catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  return (
    <Card className="!rounded-2xl" title={<span className="flex items-center gap-2"><Gem className="h-4 w-4 text-brand-600" />Declare an asset</span>} actions={<Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>}>
      <ol className="mb-6 flex gap-2 text-xs">{STEPS.map((s, i) => <li key={s} className={`flex-1 rounded-full px-3 py-1.5 text-center font-medium ring-1 ring-inset ${i === step ? 'bg-brand-600 text-white ring-brand-600' : i < step ? 'bg-ok-50 text-ok-700 ring-ok-600/20' : 'bg-white text-ink-500 ring-ink-200'}`}>{i + 1}. {s}</li>)}</ol>
      <div className="space-y-5"><ErrorAlert error={err} />
        {step === 0 && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...types].sort((x, y) => Number(!!preferredTypes?.includes(y)) - Number(!!preferredTypes?.includes(x))).map((t) => <button key={t} type="button" onClick={() => { setType(t); setD({}); setEv({}); }} className={`rounded-xl p-4 text-left ring-1 ring-inset transition hover:-translate-y-0.5 hover:shadow-md ${type === t ? 'bg-brand-50 ring-2 ring-brand-600' : 'bg-white ring-ink-200'}`}><p className="flex items-center justify-between gap-2 font-semibold text-ink-900">{COLLATERAL_FORMS[t]?.label ?? t}{preferredTypes?.length ? <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${preferredTypes.includes(t) ? 'bg-ok-50 text-ok-700' : 'bg-ink-100 text-ink-600'}`}>{preferredTypes.includes(t) ? 'Main security' : 'Extra security'}</span> : null}</p><p className="mt-1 text-xs text-ink-500">{COLLATERAL_FORMS[t]?.blurb}</p></button>)}</div>}
        {step === 1 && <><p className="text-sm text-ink-600">Tell us about your {form.label.toLowerCase()}. Fields marked * are required.</p><div className="grid gap-4 sm:grid-cols-2">{form.fields.map((f) => <div key={f.name} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}><FieldInput f={f} v={d[f.name]} showErr={showErr} onChange={(x) => setD({ ...d, [f.name]: x })} /></div>)}</div></>}
        {step === 2 && <><Alert tone="info" title="Clear evidence speeds up valuation">Take photos in good daylight with the whole item in frame. Where we ask for a document, a sharp photo or PDF of the original is fine.</Alert>
          <div className="grid gap-3 md:grid-cols-2">{form.evidence.map((e) => <CaptureUpload key={e.key} uploadId={`cap-${e.key}`} kind={e.kind} mode={e.kind === 'COLLATERAL_PHOTO' ? 'photo' : 'document'} label={`${e.label}${e.required ? ' *' : ''}`} hint={e.hint} existing={ev[e.key] ? { id: ev[e.key], status: 'CLEAN' } : null} onDone={(doc) => setEv({ ...ev, [e.key]: doc.id })} />)}</div></>}
        {step === 3 && <><dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{form.fields.filter((f) => d[f.name] !== undefined && d[f.name] !== '').map((f) => <div key={f.name}><dt className="text-xs font-medium uppercase tracking-wide text-ink-500">{f.label}</dt><dd className="mt-0.5 text-sm text-ink-900">{String(d[f.name])}</dd></div>)}</dl>
          <p className="text-sm text-ink-600">{Object.keys(ev).length} photo/document file(s) attached.</p>
          <Alert tone="warn">Pledging an asset gives the lender a legal claim on it until the loan is repaid. Everything you declare is checked and may be independently valued or inspected. Declaring false information may result in your application being declined.</Alert></>}
        <div className="flex justify-between border-t border-ink-100 pt-4">
          <Button variant="secondary" onClick={() => (step === 0 ? onCancel() : setStep(step - 1))}><ChevronLeft className="h-4 w-4" />{step === 0 ? 'Cancel' : 'Back'}</Button>
          {step < 3 ? <Button onClick={() => { if (step === 1 && missingFields.length) { setShowErr(true); return; } setStep(step + 1); }} disabled={step === 2 && missingEvidence.length > 0}>Continue</Button> : <Button loading={busy} onClick={submit}><CheckCircle2 className="h-4 w-4" />Submit asset for verification</Button>}
        </div>
        {step === 1 && showErr && missingFields.length > 0 && <p className="text-xs text-bad-600">Please fix: {missingFields.map((f) => f.label).join(', ')}</p>}
        {step === 2 && missingEvidence.length > 0 && <p className="text-xs text-ink-500">Still needed: {missingEvidence.map((e) => e.label).join(', ')}</p>}
      </div>
    </Card>);
}