'use client';
import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError, formatMoney, toMinor, useApi } from '@lending/api-client';
import { APPLICATION_STEPS, COUNTRY_BY_CODE, validateIdentifier } from '@lending/shared';
import { Alert, Badge, Button, Card, Checkbox, ErrorAlert, Field, FormFields, Input, MoneyInput, Select, Spinner, Stepper, StatusBadge, Textarea, useCountryMeta, validateFields, type FieldDef } from '@lending/ui';
import { Eye, EyeOff, Fingerprint, Gem, LifeBuoy, Lock, Plus, ShieldCheck } from 'lucide-react';
import { CollateralDeclare } from '@/components/portal/CollateralDeclare';
import { Markdown } from '@/components/portal/Markdown';
import { DocumentScanner } from '@/components/portal/capture/DocumentScanner';
import { LivenessScanner } from '@/components/portal/capture/LivenessScanner';
import { specFor } from '@/lib/capture/documentDetect';
import { useMe } from '@/lib/portal/auth';
import { UploadBox } from '@/components/portal/Upload';
import { addressFields, complianceFields, employmentFields, expenseFields, personalFields, residencyExtra } from './stepConfigs';

type Dict = Record<string, any>;
const checkIban = (x: string) => { const v = x.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(v)) return false; let rem = 0; for (const ch of v.slice(4) + v.slice(0, 4)) { for (const d of (/\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55))) rem = (rem * 10 + Number(d)) % 97; } return rem === 1; };
const STEP_ORDER = APPLICATION_STEPS.map((s) => s.key);

export function Wizard({ id }: { id: string }) {
  const app = useApi<any>(`/me/applications/${id}`);
  const meta = { data: useCountryMeta() };
  const [step, setStep] = React.useState<number | null>(null);
  const a = app.data;
  // the Security / asset step only exists for secured loans and loans above the product's threshold; otherwise it is skipped everywhere
  const needAsset = !!a?.requirements?.collateral?.required; const LAST = APPLICATION_STEPS.length;
  const hop = (n: number, dir: 1 | -1) => (APPLICATION_STEPS[n - 1]?.key === 'COLLATERAL' && !needAsset ? n + dir : n);
  React.useEffect(() => { if (a && step === null) setStep(hop(Math.min(a.currentStep ?? 2, LAST), 1)); }, [a, step]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!a || step === null) return <Spinner />;
  if (a.status !== 'DRAFT') return <Submitted a={a} />;
  const s = APPLICATION_STEPS[step - 1];
  const visible = APPLICATION_STEPS.filter((x) => x.key !== 'COLLATERAL' || needAsset); const shownN = visible.findIndex((x) => x.key === s.key) + 1;
  const countries = (meta.data ?? []).map((c) => ({ value: c.code, label: c.name }));
  const go = (n: number, dir: 1 | -1 = 1) => { setStep(Math.max(2, Math.min(LAST, hop(n, dir)))); window.scrollTo({ top: 0 }); };
  const saved = (next?: any) => { if (next) app.set(next); go(step + 1, 1); };
  const props = { a, countries, saved, back: () => go(step - 1, -1), reload: app.reload };
  const done = (a.completedSteps ?? []).filter((k: string) => k !== 'COLLATERAL' || needAsset).length; const pct = Math.min(100, Math.round((done / (visible.length - 1)) * 100));
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_330px]">
      <div className="min-w-0 space-y-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-700">Application {a.reference}</p><h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">{s.title}</h1><p className="mt-1 text-sm text-ink-500">Step {shownN} of {visible.length}{s.n > 1 ? ' · your progress is saved automatically' : ''}</p></div>
            <Link className="rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 ring-1 ring-inset ring-brand-200 hover:bg-brand-50" href="/portal/applications">Save & exit</Link>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Application progress"><div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-700 transition-all duration-500" style={{ width: `${Math.max(pct, 4)}%` }} /></div>
        </div>
        <Stepper steps={visible.map((x) => ({ key: x.key, title: x.title }))} current={shownN} done={a.completedSteps} />
        <Card className="!rounded-2xl">
        <Alert tone="info" title="Why we ask">{s.why}</Alert>
        <div className="mt-5">
          {s.key === 'LOAN_SELECTION' && <p className="text-sm">Your loan selection is complete. <button className="text-brand-700 underline" onClick={() => go(2)}>Continue</button></p>}
          {s.key === 'PERSONAL_PROFILE' && <PersonalStep {...props} />}
          {s.key === 'RESIDENCY' && <ResidencyStep {...props} />}
          {s.key === 'IDENTITY' && <IdentityStep {...props} />}
          {s.key === 'EMPLOYMENT' && <EmploymentStep {...props} />}
          {s.key === 'FINANCIAL_PROFILE' && <FinancialStep {...props} />}
          {s.key === 'DOCUMENTS' && <DocumentsStep {...props} />}
          {s.key === 'COLLATERAL' && <CollateralStep {...props} />}
          {s.key === 'CREDIT_AUTHORIZATION' && <CreditAuthStep {...props} />}
          {s.key === 'COMPLIANCE_CHECKS' && <ComplianceStep {...props} />}
          {s.key === 'REVIEW' && <ReviewStep {...props} />}
          {s.key === 'AGREEMENT' && <AgreementStep {...props} />}
          {s.key === 'SUBMISSION' && <SubmitStep {...props} />}
        </div>
      </Card>
      </div>
      <aside className="hidden lg:block"><div className="sticky top-24 space-y-4">
        <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-ink-900 via-ink-800 to-brand-900 p-6 text-white shadow-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-200">Your request</p>
          <p className="mt-3 font-display text-4xl font-semibold tabular-nums tracking-tight">{formatMoney(a.amountMinor, a.currency)}</p>
          <p className="mt-1 text-sm text-ink-200">{a.productName}</p>
          <dl className="mt-5 space-y-2 border-t border-white/10 pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-ink-300">Reference</dt><dd className="font-medium">{a.reference}</dd></div>
            {a.termPeriods ? <div className="flex justify-between"><dt className="text-ink-300">Term</dt><dd className="font-medium">{a.termPeriods} {String(a.frequency ?? 'MONTHLY').toLowerCase().replace('ly', 's')}</dd></div> : null}
            <div className="flex justify-between"><dt className="text-ink-300">Completed</dt><dd className="font-medium">{pct}%</dd></div>
          </dl>
        </div>
        <div className="rounded-2xl bg-white p-4 text-sm shadow-card ring-1 ring-ink-100"><p className="flex items-center gap-2 font-semibold text-ink-900"><ShieldCheck className="h-4 w-4 text-ok-600" />Your data is protected</p><p className="mt-1 text-xs leading-relaxed text-ink-500">Everything you enter is encrypted. Identity documents and recordings are stored in a separate secure vault and only used to assess your application.</p></div>
      </div></aside>
    </div>
  );
}

/**
 * Resume support. A step that was already saved shows "Continue" (no re-submission) until the person actually changes something.
 * `useDirty(snapshot)` is true once the live values differ from what the step showed when it was opened.
 */
function useDirty(snapshot: unknown) { const base = React.useRef<string>(); const now = JSON.stringify(snapshot); if (base.current === undefined) base.current = now; return now !== base.current; }
type Resume = { done: boolean; dirty: boolean; skip: () => void };
function Nav({ back, busy, onNext, nextLabel = 'Save and continue', disabled, resume }: { back: () => void; busy?: boolean; onNext: () => void; nextLabel?: string; disabled?: boolean; resume?: Resume }) {
  const skipping = !!resume?.done && !resume.dirty;
  return <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><Button variant="secondary" onClick={back}>Back</Button>
    <div className="flex items-center gap-3">{skipping && <span className="text-xs text-ok-700">✓ Saved — nothing changed</span>}<Button loading={busy} onClick={skipping ? resume!.skip : onNext} disabled={skipping ? false : disabled}>{skipping ? 'Continue' : nextLabel}</Button></div></div>;
}
function useSave(a: any, key: string, saved: (n?: any) => void) {
  const [busy, setBusy] = React.useState(false); const [err, setErr] = React.useState<ApiError | null>(null);
  const save = async (body: any) => { setBusy(true); setErr(null); try { saved(await api(`/me/applications/${a.id}/steps/${key}`, { method: 'PUT', body })); } catch (e) { setErr(e as ApiError); window.scrollTo({ top: 0 }); } finally { setBusy(false); } };
  return { busy, err, save, done: (a.completedSteps ?? []).includes(key) as boolean, skip: () => saved() };
}
/** Client-side check before calling the API: shows every problem at once and scrolls to the first. Returns true when the form is fine. */
function useGate(fields: FieldDef[], v: Dict) {
  const [show, setShow] = React.useState(false);
  const check = () => { const e = validateFields(fields, v); if (Object.keys(e).length) { setShow(true); setTimeout(() => document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30); return false; } return true; };
  return { show, check };
}
const fieldErrors = (err: ApiError | null) => Object.fromEntries((err?.fields ?? []).map((f) => [f.path, f.message]));

function PhoneBlock() {
  const { me, reload } = useMe();
  const [phone, setPhone] = React.useState(''); const [sent, setSent] = React.useState(false); const [code, setCode] = React.useState(''); const [busy, setBusy] = React.useState(false); const [err, setErr] = React.useState<ApiError | null>(null);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } };
  if (me?.phoneVerified) return <div className="flex items-center gap-2 rounded-xl bg-ok-50 px-4 py-3 text-sm text-ok-700 ring-1 ring-inset ring-ok-600/20"><ShieldCheck className="h-4 w-4" />Your mobile number is verified. We will use it for security codes and important updates.</div>;
  return (<div className="rounded-xl border border-ink-200 p-4"><p className="text-sm font-semibold text-ink-900">Mobile phone number <span className="text-bad-600">*</span></p><p className="text-xs text-ink-500">We text a 6-digit code to confirm it is yours. Use international format, e.g. +14155550123.</p>
    <div className="mt-3 space-y-3"><ErrorAlert error={err} />
      {!sent ? <div className="flex flex-wrap gap-2"><Input className="max-w-xs" rule="phone" value={phone} onValueChange={setPhone} /><Button variant="secondary" loading={busy} disabled={!/^\+[1-9]\d{6,14}$/.test(phone)} onClick={() => run(async () => { await api('/auth/security/phone/start', { body: { phone } }); setSent(true); })}>Send code</Button></div>
        : <div className="flex flex-wrap gap-2"><Input className="max-w-[10rem]" rule="otp" placeholder="6-digit code" value={code} onValueChange={setCode} /><Button loading={busy} disabled={code.length !== 6} onClick={() => run(async () => { await api('/auth/security/phone/finish', { body: { code } }); await reload(); })}>Verify</Button><Button variant="ghost" onClick={() => { setSent(false); setCode(''); }}>Change number</Button></div>}
    </div></div>);
}
function PersonalStep({ a, countries, saved, back }: any) {
  const [v, setV] = React.useState<Dict>({ preferredLanguage: 'en', ...(a.answers.PERSONAL_PROFILE ?? {}), citizenship: a.answers.PERSONAL_PROFILE?.citizenships?.[0] });
  const { busy, err, save, done, skip } = useSave(a, 'PERSONAL_PROFILE', saved); const dirty = useDirty(v);
  const fields = React.useMemo(() => personalFields(countries, a.country), [countries, a.country]); const gate = useGate(fields, v);
  return (<><ErrorAlert error={err} /><div className="mt-3 space-y-5"><PhoneBlock /><FormFields fields={fields} values={v} onChange={setV} errors={fieldErrors(err)} showAllErrors={gate.show} /></div>
    <Nav back={back} busy={busy} resume={{ done, dirty, skip }} onNext={() => { if (!gate.check()) return; const { citizenship, ...rest } = v; save({ ...rest, countryOfResidence: a.country, citizenships: citizenship ? [citizenship] : undefined }); }} /></>);
}

function ResidencyStep({ a, saved, back }: any) {
  const req = a.requirements;
  const [v, setV] = React.useState<Dict>(a.answers.RESIDENCY ?? { address: { country: a.country } });
  const { busy, err, save, done, skip } = useSave(a, 'RESIDENCY', saved); const dirty = useDirty(v);
  const fields = React.useMemo(() => [...addressFields('address', req.regionLabel, a.country ? req.regions : []), ...residencyExtra], [a.country, req]); const gate = useGate(fields, v);
  return (<><ErrorAlert error={err} /><div className="mt-3"><FormFields fields={fields} values={v} onChange={setV} errors={fieldErrors(err)} showAllErrors={gate.show} /></div>
    <Nav back={back} busy={busy} resume={{ done, dirty, skip }} onNext={() => { if (gate.check()) save({ ...v, address: { ...v.address, country: a.country } }); }} /></>);
}

const docLabel = (t: string) => ({ NATIONAL_ID_CARD: 'National ID card', STATE_ID: 'State ID', PROVINCIAL_ID: 'Provincial ID', DRIVING_LICENCE: 'Driving licence', PASSPORT: 'Passport', RESIDENCE_PERMIT: 'Residence permit' } as Dict)[t] ?? t.replace(/_/g, ' ').toLowerCase();

/** A numbered section of the identity step: medallion + title + status chip, so the three parts (ID, second document, face check) read as one guided checklist. */
function IdSection({ n, title, blurb, state, children }: { n: number; title: string; blurb: string; state: 'done' | 'todo' | 'optional'; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-5 shadow-card ring-1 ring-ink-100 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3.5">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-bold ring-1 ring-inset ${state === 'done' ? 'bg-ok-600 text-white ring-ok-700/30' : 'bg-ink-900 text-white ring-ink-900'}`}>{state === 'done' ? '✓' : n}</span>
          <div><h3 className="font-display text-lg font-semibold tracking-tight text-ink-900">{title}</h3><p className="mt-0.5 max-w-xl text-sm text-ink-500">{blurb}</p></div>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-inset ${state === 'done' ? 'bg-ok-50 text-ok-700 ring-ok-600/20' : state === 'optional' ? 'bg-ink-100 text-ink-600 ring-ink-300/40' : 'bg-warn-50 text-warn-700 ring-warn-600/20'}`}>{state === 'done' ? 'Complete' : state === 'optional' ? 'Optional for you' : 'Required'}</span>
      </header>
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

function IdentityStep({ a, saved, back, reload }: any) {
  const req = a.requirements; const prev = a.answers.IDENTITY ?? {};
  const rule = req.idPairRule ?? { primary: [], second: [] }; const waiver = req.identityWaiver as { status?: string; reason?: string } | null; const waived = waiver?.status === 'GRANTED';
  const primaryTypes: string[] = rule.primary.length ? rule.primary : rule.second;
  const [v, setV] = React.useState<Dict>({ documentIssuingCountry: a.country, idType: req.identifiers?.[0]?.type, ...prev });
  const [v2, setV2] = React.useState<Dict>({ documentIssuingCountry: a.country, ...(prev.secondDocument ?? {}) });
  const [showId, setShowId] = React.useState(false);
  React.useEffect(() => { if (!showId) return; const t = setTimeout(() => setShowId(false), 20000); return () => clearTimeout(t); }, [showId]); // re-hide automatically
  const [ids, setIds] = React.useState<Dict>({ front: prev.frontDocumentId, back: prev.backDocumentId, selfie: prev.selfieDocumentId, selfieVideo: prev.livenessVideoDocumentId, selfieFrames: prev.livenessFrameDocumentIds, front2: prev.secondDocument?.frontDocumentId, back2: prev.secondDocument?.backDocumentId });
  const [mrz, setMrz] = React.useState((prev.mrzLines ?? []).join('\n'));
  const [consentId, setConsentId] = React.useState<string | null>(prev.biometricConsentId ?? null);
  const [consentBusy, setConsentBusy] = React.useState(false); const [consentErr, setConsentErr] = React.useState<ApiError | null>(null);
  const [wOpen, setWOpen] = React.useState(false); const [wReason, setWReason] = React.useState(''); const [wBusy, setWBusy] = React.useState(false); const [wErr, setWErr] = React.useState<ApiError | null>(null);
  const { busy, err, save, done, skip } = useSave(a, 'IDENTITY', saved);
  // Details saved earlier stay saved: the document number and national identifier are shown masked and are NOT asked for again unless the person chooses to replace them.
  const onFile = !!prev.identityRecordId; const onFile2 = !!prev.secondDocument?.identityRecordId;
  const [editNums, setEditNums] = React.useState(!onFile); const [editNums2, setEditNums2] = React.useState(!onFile2);
  const keep = onFile && !editNums; const keep2 = onFile2 && !editNums2 && !!v2.documentType && v2.documentType === prev.secondDocument?.documentType;
  const [showErrs, setShowErrs] = React.useState(false);
  const idDef = (COUNTRY_BY_CODE as any)[a.country]?.identifiers?.find((i: any) => i.type === v.idType);
  const idRule = /SSN/i.test(String(v.idType ?? '')) ? 'ssn' : 'alnumId';
  const idCheck = v.idValue && idDef?.validator ? validateIdentifier(idDef.validator, v.idValue) : null; const idErr = v.idValue ? (idCheck && !idCheck.valid ? idCheck.reason ?? 'This number does not look right' : null) : (showErrs ? 'Required' : null);
  const doc = (k: string) => a.documents.find((d: any) => d.id === ids[k]);
  const secondTypes: string[] = rule.second.filter((t: string) => t !== v.documentType);

  // Consent comes FIRST: the facial check stays locked until the customer agrees, and the server refuses a recording without it.
  const toggleConsent = async (on: boolean) => {
    setConsentBusy(true); setConsentErr(null);
    try {
      if (on) setConsentId((await api('/me/consents', { body: { purpose: 'BIOMETRIC_LIVENESS', granted: true } })).id);
      else { await api('/me/consents', { body: { purpose: 'BIOMETRIC_LIVENESS', granted: false } }); setConsentId(null); setIds((x) => ({ ...x, selfie: undefined })); }
    } catch (e) { setConsentErr(e as ApiError); } finally { setConsentBusy(false); }
  };
  const sendWaiver = async () => {
    setWBusy(true); setWErr(null);
    try { await api(`/me/applications/${a.id}/identity-waiver`, { body: { reason: wReason } }); setWOpen(false); await reload?.(); } catch (e) { setWErr(e as ApiError); } finally { setWBusy(false); }
  };

  const numsOk1 = keep || (!!v.documentNumber && String(v.documentNumber).length >= 4 && !!v.documentExpiry && /^[A-Za-z]{2}$/.test(v.documentIssuingCountry ?? ''));
  const firstDone = !!ids.front && !!v.documentType && (specFor(v.documentType).sides === 1 || !!ids.back);
  const secondFilled = !!(v2.documentType && ids.front2 && (specFor(v2.documentType).sides === 1 || ids.back2));
  const secondComplete = secondFilled && (keep2 || (!!v2.documentNumber && String(v2.documentNumber).length >= 4 && !!v2.documentExpiry));
  const faceDone = !!consentId && !!ids.selfie;
  const needSecond = !waived;
  const idOk = !(req.identifiers.length > 0) || keep || (!!v.idType && !!v.idValue && !idErr);
  const dirty = useDirty({ v, v2, ids, mrz, consentId, editNums, editNums2 });
  const submit = () => {
    setShowErrs(true); if (!idOk || !numsOk1) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const lines = mrz.split('\n').map((l: string) => l.trim()).filter(Boolean);
    const second = secondComplete ? (keep2 ? { documentType: v2.documentType, frontDocumentId: ids.front2, backDocumentId: ids.back2 || undefined, keepExisting: true } : { documentType: v2.documentType, documentNumber: v2.documentNumber, documentIssuingCountry: (v2.documentIssuingCountry || a.country).toUpperCase(), documentExpiry: v2.documentExpiry, documentIssueDate: v2.documentIssueDate || undefined, frontDocumentId: ids.front2, backDocumentId: ids.back2 || undefined }) : undefined;
    const face = { frontDocumentId: ids.front, backDocumentId: ids.back || undefined, selfieDocumentId: ids.selfie, livenessVideoDocumentId: ids.selfieVideo || undefined, livenessFrameDocumentIds: ids.selfieFrames?.length ? ids.selfieFrames : undefined, biometricConsentId: consentId, mrzLines: lines.length >= 2 ? lines : undefined, secondDocument: second };
    save(keep ? { documentType: v.documentType ?? prev.documentType, keepExisting: true, ...face } : { documentType: v.documentType, documentNumber: v.documentNumber, documentIssuingCountry: String(v.documentIssuingCountry ?? '').toUpperCase(), documentExpiry: v.documentExpiry, documentIssueDate: v.documentIssueDate || undefined, nationalIdentifier: v.idType && v.idValue ? { type: v.idType, value: v.idValue } : undefined, ...face });
  };

  return (<div className="space-y-5"><ErrorAlert error={err} />
    <div className="flex items-start gap-3 rounded-2xl bg-gradient-to-br from-ink-900 to-brand-900 p-5 text-white shadow-premium">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-inset ring-white/20"><Fingerprint className="h-5 w-5 text-brand-200" /></span>
      <div><p className="font-display text-lg font-semibold tracking-tight">Three quick parts, about three minutes</p><p className="mt-0.5 text-sm text-ink-200">Your ID, a second document, then a short facial check. Everything is encrypted, and your progress is saved.</p></div>
    </div>

    <IdSection n={1} title="Your identity document" blurb={`Use your ${primaryTypes.map(docLabel).join(' / ').toLowerCase()}. Details must match your document exactly.`} state={firstDone && numsOk1 ? 'done' : 'todo'}>
      <FormFields values={v} onChange={setV} errors={fieldErrors(err)} showAllErrors={showErrs} fields={[
        { name: 'documentType', label: 'Document type', type: 'select', required: true, options: primaryTypes.map((d) => ({ value: d, label: docLabel(d) })) },
        ...(keep ? [] : [{ name: 'documentNumber', label: 'Document number', required: true, rule: 'docNumber' }, { name: 'documentIssuingCountry', label: 'Issuing country (2-letter code)', required: true, rule: 'country2' }, { name: 'documentIssueDate', label: 'Issue date', type: 'date', dates: 'past' }, { name: 'documentExpiry', label: 'Expiry date', type: 'date', required: true, dates: 'future' }] as FieldDef[])]} />
      {keep && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ok-50 p-4 ring-1 ring-inset ring-ok-600/20"><div className="text-sm"><p className="flex items-center gap-2 font-medium text-ok-700"><ShieldCheck className="h-4 w-4" />Details already saved</p><p className="mt-1 text-ink-700">{docLabel(prev.documentType)} <span className="font-mono">{prev.documentNumberMask}</span> · expires {prev.documentExpiry}{prev.identifierMask ? <> · {prev.identifierType?.replace(/_/g, ' ')} <span className="font-mono">{prev.identifierMask}</span></> : null}</p></div><Button size="sm" variant="secondary" onClick={() => setEditNums(true)}>Replace these details</Button></div>}
      <DocumentScanner heading={`Scan your ${v.documentType ? docLabel(v.documentType).toLowerCase() : 'identity document'}`} documentType={v.documentType} applicationId={a.id} front={doc('front')} back={doc('back')} onComplete={(r) => setIds({ ...ids, ...(r.front ? { front: r.front.id } : {}), ...(r.back ? { back: r.back.id } : {}) })} />
      <details className="rounded-xl bg-ink-50 p-3 text-sm"><summary className="cursor-pointer font-medium">Passport or ID card with a machine-readable zone (optional, speeds up verification)</summary><p className="mt-2 text-xs text-ink-500">Copy the 2 or 3 lines of characters at the bottom of the document exactly as printed.</p><Textarea rows={3} maxLength={140} className="mt-2 font-mono text-xs uppercase" value={mrz} onChange={(e) => setMrz(e.target.value.toUpperCase().replace(/[^A-Z0-9<\n]/g, ''))} /></details>
      {req.identifiers.length > 0 && !keep && (
        <div className="rounded-2xl border border-ink-200 p-4"><p className="flex items-center gap-2 text-sm font-semibold"><Lock className="h-4 w-4 text-ink-500" />{req.identifiers[0]?.label ?? 'National identifier'} <span className="text-bad-600">*</span><span className="font-normal text-ink-500">(required)</span></p>
          <div className="mt-2"><Alert tone="info">{req.identifiers[0].note ?? 'This is requested only for identity and credit-reporting purposes. It is encrypted and stored in a separate vault; our staff only see a masked value.'}</Alert></div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="Type"><Select value={v.idType ?? ''} placeholder="Select…" options={req.identifiers.map((i: any) => ({ value: i.type, label: i.label }))} onChange={(e) => setV({ ...v, idType: e.target.value, idValue: '' })} /></Field>
            <Field label="Number" error={idErr ?? undefined}><div className="relative"><Input rule={idRule} type={showId ? 'text' : 'password'} autoCorrect="off" required aria-invalid={idErr ? true : undefined} className="pr-11" value={v.idValue ?? ''} onValueChange={(c) => setV({ ...v, idValue: c })} onBlur={() => setShowId(false)} /><button type="button" aria-label={showId ? 'Hide number' : 'Show number'} aria-pressed={showId} onMouseDown={(e) => e.preventDefault()} onClick={() => setShowId(!showId)} className="absolute inset-y-0 right-2 grid w-8 place-items-center rounded-md text-ink-500 hover:bg-ink-100 hover:text-ink-800">{showId ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></Field></div></div>)}
    </IdSection>

    <IdSection n={2} title="A second document" blurb={`Add a ${secondTypes.map(docLabel).join(' or ').toLowerCase() || 'second document'} so we can cross-check your identity.`} state={secondComplete ? 'done' : waived ? 'optional' : 'todo'}>
      {waived && <Alert tone="ok" title="You can continue with one document">An administrator has approved your request. You may still add a second document if you have one. The facial check below is still required.</Alert>}
      {waiver?.status === 'REQUESTED' && <Alert tone="info" title="Request sent — we will reply in Secure messages">An administrator is reviewing it. You will be able to continue as soon as it is approved; you can leave this page and come back.</Alert>}
      {waiver?.status === 'DECLINED' && <Alert tone="warn" title="We could not waive the second document">Please add a {secondTypes.map(docLabel).join(' or ').toLowerCase()}, or reply in Secure messages if you need help.</Alert>}
      {secondTypes.length > 0 && <>
        <FormFields values={v2} onChange={setV2} errors={{}} fields={[
          { name: 'documentType', label: 'Second document type', type: 'select', options: secondTypes.map((d) => ({ value: d, label: docLabel(d) })), required: needSecond },
          ...(keep2 ? [] : [{ name: 'documentNumber', label: 'Document number', required: needSecond, rule: 'docNumber' }, { name: 'documentIssuingCountry', label: 'Issuing country (2-letter code)', rule: 'country2' }, { name: 'documentIssueDate', label: 'Issue date', type: 'date', dates: 'past' }, { name: 'documentExpiry', label: 'Expiry date', type: 'date', required: needSecond, dates: 'future' }] as FieldDef[])]} />
        {keep2 && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ok-50 p-4 ring-1 ring-inset ring-ok-600/20"><p className="text-sm text-ink-700"><span className="font-medium text-ok-700">Details already saved</span> · {docLabel(prev.secondDocument.documentType)} <span className="font-mono">{prev.secondDocument.documentNumberMask}</span> · expires {prev.secondDocument.documentExpiry}</p><Button size="sm" variant="secondary" onClick={() => setEditNums2(true)}>Replace</Button></div>}
        <DocumentScanner heading={`Scan your ${v2.documentType ? docLabel(v2.documentType).toLowerCase() : 'second document'}`} uploadPrefix="up-id2" documentType={v2.documentType} applicationId={a.id} front={doc('front2')} back={doc('back2')} onComplete={(r) => setIds({ ...ids, ...(r.front ? { front2: r.front.id } : {}), ...(r.back ? { back2: r.back.id } : {}) })} />
      </>}
      {!waived && waiver?.status !== 'REQUESTED' && (
        <div className="rounded-2xl bg-ink-50 p-4 ring-1 ring-inset ring-ink-200">
          <div className="flex flex-wrap items-center justify-between gap-3"><p className="flex items-center gap-2 text-sm font-medium text-ink-800"><LifeBuoy className="h-4 w-4 text-brand-700" />Can’t provide a second document?</p>{!wOpen && <Button size="sm" variant="secondary" onClick={() => setWOpen(true)}>Tell us</Button>}</div>
          {wOpen && <div className="mt-3 space-y-3"><ErrorAlert error={wErr} /><Field label="Briefly, why not?" hint="We will message you back. An administrator can let you continue with the document you have."><Textarea rows={3} maxLength={500} value={wReason} onChange={(e) => setWReason(e.target.value)} placeholder="e.g. I don’t hold a driving licence or a valid passport." /></Field><div className="flex gap-2"><Button size="sm" loading={wBusy} disabled={wReason.trim().length < 10} onClick={sendWaiver}>Send to our team</Button><Button size="sm" variant="ghost" onClick={() => setWOpen(false)}>Cancel</Button></div></div>}
        </div>)}
    </IdSection>

    <IdSection n={3} title="Facial check" blurb="Required for every application. It confirms that the person in your documents is you." state={faceDone ? 'done' : 'todo'}>
      <ErrorAlert error={consentErr} />
      <div className={`rounded-2xl p-4 ring-1 ring-inset ${consentId ? 'bg-ok-50 ring-ok-600/25' : 'bg-brand-50/60 ring-brand-200'}`}>
        <Checkbox checked={!!consentId} disabled={consentBusy} onChange={toggleConsent} label="I consent to my face being scanned and compared with my identity documents" description="This is required to continue. We keep the recording as part of your verification record. You can withdraw consent later, and we will verify you another way." />
      </div>
      <LivenessScanner consented={!!consentId} applicationId={a.id} existing={doc('selfie')} onComplete={(d, x) => setIds({ ...ids, selfie: d.id, selfieVideo: x.videoDocumentId, selfieFrames: x.frameDocumentIds })} />
    </IdSection>

    <Nav back={back} busy={busy} resume={{ done, dirty, skip }} disabled={!firstDone || !numsOk1 || !faceDone || (needSecond && !secondComplete) || (secondFilled && !secondComplete) || !idOk} onNext={submit} />
  </div>);
}

function EmploymentStep({ a, saved, back }: any) {
  const [v, setV] = React.useState<Dict>(a.answers.EMPLOYMENT ?? {});
  const { busy, err, save, done, skip } = useSave(a, 'EMPLOYMENT', saved); const dirty = useDirty(v);
  const fields = React.useMemo(() => employmentFields(), []); const gate = useGate(fields, v);
  return (<><ErrorAlert error={err} /><div className="mt-3"><FormFields fields={fields} values={v} onChange={setV} currency={a.currency} errors={fieldErrors(err)} showAllErrors={gate.show} /></div><Nav back={back} busy={busy} resume={{ done, dirty, skip }} onNext={() => { if (gate.check()) save(v); }} /></>);
}

const INCOME = ['SALARY', 'BUSINESS', 'RENTAL', 'INVESTMENT', 'PENSION', 'BENEFITS', 'OTHER'];
const LIAB = ['CREDIT_CARD', 'MORTGAGE', 'PERSONAL_LOAN', 'AUTO_LOAN', 'STUDENT_LOAN', 'OVERDRAFT', 'GUARANTEE', 'OTHER'];
const ASSET = ['PROPERTY', 'VEHICLE', 'SAVINGS', 'INVESTMENTS', 'BUSINESS', 'OTHER'];
function ListEditor({ title, rows, setRows, fields, blank, currency }: { title: string; rows: Dict[]; setRows: (r: Dict[]) => void; fields: any[]; blank: Dict; currency: string }) {
  return (
    <div><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{title}</h3><Button size="sm" variant="secondary" onClick={() => setRows([...rows, { ...blank }])}>Add</Button></div>
      <div className="mt-2 space-y-3">{rows.map((r, i) => (
        <div key={i} className="grid gap-3 rounded-lg bg-ink-50 p-3 sm:grid-cols-4">
          {fields.map((f) => <Field key={f.k} label={f.label}>{f.options ? <Select value={r[f.k] ?? ''} options={f.options.map((o: string) => ({ value: o, label: o.replace(/_/g, ' ').toLowerCase() }))} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, [f.k]: e.target.value } : x)))} /> : f.money ? <MoneyInput currency={currency} value={r[f.k]} onChange={(m) => setRows(rows.map((x, j) => (j === i ? { ...x, [f.k]: m } : x)))} /> : <Input rule={f.rule ?? 'text'} maxLength={undefined} value={r[f.k] ?? ''} onValueChange={(c) => setRows(rows.map((x, j) => (j === i ? { ...x, [f.k]: c } : x)))} />}</Field>)}
          <button className="self-end pb-2 text-left text-xs text-bad-600" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button></div>))}
        {!rows.length && <p className="text-sm text-ink-500">None added.</p>}</div></div>
  );
}
function FinancialStep({ a, saved, back }: any) {
  const prev = a.answers.FINANCIAL_PROFILE ?? {};
  const [income, setIncome] = React.useState<Dict[]>(prev.income ?? [{ source: 'SALARY' }]);
  const [exp, setExp] = React.useState<Dict>(prev.expenses ?? {});
  const [liab, setLiab] = React.useState<Dict[]>(prev.liabilities ?? []);
  const [assets, setAssets] = React.useState<Dict[]>(prev.assets ?? []);
  const [dep, setDep] = React.useState<number | undefined>(prev.dependants);
  const [bank, setBank] = React.useState<Dict>({ country: a.country, ...(prev.bank ?? {}) });
  const { busy, err, save, done, skip } = useSave(a, 'FINANCIAL_PROFILE', saved); const dirty = useDirty({ income, exp, liab, assets, dep, bank });
  const [bankErr, setBankErr] = React.useState<string | null>(null);
  const banks = useApi<any[]>('/me/bank-accounts');
  return (<div className="space-y-6"><ErrorAlert error={err} />
    <ListEditor title="Monthly income" currency={a.currency} rows={income} setRows={setIncome} blank={{ source: 'SALARY' }} fields={[{ k: 'source', label: 'Source', options: INCOME }, { k: 'monthlyMinor', label: 'Per month (after tax)', money: true }]} />
    <div><h3 className="mb-2 text-sm font-semibold">Regular monthly expenses</h3><FormFields fields={expenseFields} values={exp} onChange={setExp} currency={a.currency} /></div>
    <ListEditor title="Existing debts & commitments" currency={a.currency} rows={liab} setRows={setLiab} blank={{ kind: 'CREDIT_CARD' }} fields={[{ k: 'kind', label: 'Type', options: LIAB }, { k: 'lender', label: 'Lender', rule: 'businessName' }, { k: 'outstandingMinor', label: 'Outstanding', money: true }, { k: 'monthlyPaymentMinor', label: 'Monthly payment', money: true }]} />
    <ListEditor title="Assets (optional)" currency={a.currency} rows={assets} setRows={setAssets} blank={{ kind: 'SAVINGS' }} fields={[{ k: 'kind', label: 'Type', options: ASSET }, { k: 'description', label: 'Description', rule: 'text' }, { k: 'valueMinor', label: 'Value', money: true }]} />
    <Field label="Number of financial dependants"><Input rule="int" maxLength={2} className="max-w-32" value={dep ?? ''} onValueChange={(c) => setDep(c === '' ? undefined : Math.min(20, Number(c)))} /></Field>
    <div className="rounded-lg border border-ink-200 p-4"><h3 className="text-sm font-semibold">Payout bank account</h3><p className="text-xs text-ink-500">Funds are only paid to an account in your own name. We verify ownership.</p>
      {prev.bank?.bankAccountId || banks.data?.length ? <p className="mt-2 text-sm">Using account ending <strong>{prev.bank?.last4 ?? banks.data?.[0]?.last4}</strong> ({banks.data?.[0]?.status?.toLowerCase().replace(/_/g, ' ')}). <button className="text-brand-700 underline" onClick={() => setBank({ ...bank, replace: true })}>Use a different account</button></p> : null}
      {(!banks.data?.length || bank.replace) && <div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="Account holder name"><Input rule="name" value={bank.holderName ?? ''} onValueChange={(c) => setBank({ ...bank, holderName: c })} /></Field><Field label="IBAN / account number" error={bankErr ?? undefined} hint="Spaces are added for you"><Input rule={/^[A-Za-z]{2}\d{2}/.test(bank.accountIdentifier ?? '') ? 'iban' : 'accountNumber'} value={bank.accountIdentifier ?? ''} onValueChange={(c) => { setBank({ ...bank, accountIdentifier: c }); setBankErr(null); }} /></Field><Field label="Routing / sort code (if applicable)"><Input rule="routing" value={bank.routing ?? ''} onValueChange={(c) => setBank({ ...bank, routing: c })} /></Field><Field label="Bank name"><Input rule="businessName" value={bank.bankName ?? ''} onValueChange={(c) => setBank({ ...bank, bankName: c })} /></Field></div>}</div>
    <Nav back={back} busy={busy} resume={{ done, dirty, skip }} onNext={() => { if (bank.accountIdentifier && /^[A-Za-z]{2}\d{2}/.test(bank.accountIdentifier) && !checkIban(bank.accountIdentifier)) { setBankErr('This IBAN does not pass the checksum — check for a typo'); return; } save({ currency: a.currency, income: income.filter((i) => i.monthlyMinor !== undefined), expenses: exp, liabilities: liab.map((l) => ({ ...l, outstandingMinor: l.outstandingMinor ?? 0, monthlyPaymentMinor: l.monthlyPaymentMinor ?? 0 })), assets: assets.filter((x) => x.valueMinor !== undefined), dependants: dep, bank: bank.accountIdentifier ? { holderName: bank.holderName, country: bank.country, accountIdentifier: bank.accountIdentifier, routing: bank.routing, bankName: bank.bankName } : undefined }); }} /></div>);
}

function DocumentsStep({ a, saved, back, reload }: any) {
  const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false);
  const docs = a.requirements.documents.filter((d: any) => !['GOVERNMENT_ID_FRONT', 'GOVERNMENT_ID_BACK', 'SELFIE_LIVENESS'].includes(d.kind));
  const latest = (k: string) => [...a.documents].reverse().find((d: any) => d.kind === k);
  const done = async () => { setBusy(true); setErr(null); try { saved(await api(`/me/applications/${a.id}/documents/complete`, { body: {} })); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } };
  return (<><ErrorAlert error={err} />
    <div className="mt-3 space-y-3">{docs.length === 0 ? <p className="text-sm text-ink-600">No additional documents are required for your application.</p> : docs.map((d: any) => <UploadBox key={d.kind} kind={d.kind} applicationId={a.id} label={`${d.kind.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c: string) => c.toUpperCase())}${d.optional ? ' (optional)' : ''}`} hint={d.reason} existing={latest(d.kind)} onDone={() => reload()} onRemoved={() => reload()} />)}</div>
    {!!a.openInformationRequests?.length && <div className="mt-4"><Alert tone="warn" title="We asked for more information">{a.openInformationRequests.flatMap((r: any) => r.items).map((i: any, k: number) => <p key={k}>• {i.text} — {i.reason}</p>)}</Alert></div>}
    <Nav back={back} busy={busy} onNext={done} /></>);
}

function CreditAuthStep({ a, saved, back }: any) {
  const already = (a.completedSteps ?? []).includes('CREDIT_AUTHORIZATION'); const [redo, setRedo] = React.useState(false); const skipping = already && !redo;
  const [disc, setDisc] = React.useState<any>(null); const [read, setRead] = React.useState(false); const [checked, setChecked] = React.useState<Dict>({});
  const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false);
  const labels: Dict = { IDENTITY_VERIFICATION: 'I authorise identity verification checks', CREDIT_REPORT_ACCESS: 'I authorise a credit report to be obtained and used to assess this application', BIOMETRIC_LIVENESS: 'I consent to biometric face comparison', AUTOMATED_DECISIONING: 'I understand some decisions may be made by automated means, and that I can ask for a person to review any decision', ELECTRONIC_COMMUNICATIONS: 'I agree to receive documents and notices electronically in my secure portal' };
  const required = a.requirements.consents.filter((c: string) => c !== 'BIOMETRIC_LIVENESS');
  React.useEffect(() => { if (skipping) return; api(`/me/applications/${a.id}/disclosures/PRE_CONTRACTUAL_DISCLOSURE`, { body: {} }).then(setDisc).catch((e) => setErr(e)); }, [a.id, skipping]);
  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      await api(`/me/agreements/${disc.id}/acknowledge`, { body: {} });
      const ids: string[] = [];
      for (const p of required) ids.push((await api('/me/consents', { body: { purpose: p, granted: true } })).id);
      saved(await api(`/me/applications/${a.id}/steps/CREDIT_AUTHORIZATION`, { method: 'PUT', body: { consentIds: ids, disclosureVersionId: disc.id, acknowledgedAt: new Date().toISOString() } }));
    } catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  if (skipping) return (<><Alert tone="ok" title="Already done">You have read the disclosure and given the required permissions for this application. You do not need to do it again.</Alert><div className="mt-4 flex items-center justify-between"><Button variant="secondary" onClick={back}>Back</Button><div className="flex gap-2"><Button variant="ghost" onClick={() => setRedo(true)}>Review again</Button><Button onClick={() => saved()}>Continue</Button></div></div></>);
  return (<><ErrorAlert error={err} />
    {!disc ? <Spinner /> : <div className="mt-3 max-h-96 overflow-auto rounded-lg bg-ink-50 p-4" onScroll={(e) => { const t = e.currentTarget; if (t.scrollTop + t.clientHeight >= t.scrollHeight - 8) setRead(true); }}><Markdown text={disc.markdown} /></div>}
    {disc && !read && <p className="mt-2 text-xs text-ink-500">Scroll to the end of the disclosure to continue.</p>}
    <div className="mt-4 space-y-3">{required.map((p: string) => <Checkbox key={p} label={labels[p] ?? p} checked={!!checked[p]} onChange={(v) => setChecked({ ...checked, [p]: v })} />)}</div>
    <Nav back={back} busy={busy} disabled={!read || !required.every((p: string) => checked[p])} onNext={submit} nextLabel="I agree — continue" /></>);
}

/** Security step: shown for secured loans and for loans above the product's asset threshold. Declares the asset(s) backing this application; staff verify and value them after submission. */
function CollateralStep({ a, saved, back }: any) {
  const info = a.requirements.collateral ?? {}; const all: string[] = info.types ?? []; const preferred: string[] = info.preferredTypes ?? [];
  const q = useApi<any[]>('/me/collateral'); const { busy, err, save, done, skip } = useSave(a, 'COLLATERAL', saved);
  const [sel, setSel] = React.useState<string[]>(a.answers.COLLATERAL?.assetIds ?? []); const [adding, setAdding] = React.useState(false); const dirty = useDirty(sel);
  const pretty = (t: string) => t.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  const isPrimary = (t: string) => !preferred.length || preferred.includes(t);
  // ALL declared assets are listed (the same list as "Assets you offer as security"), whatever their type
  const usable = (q.data ?? []).filter((x: any) => ['PENDING', 'ACTIVE'].includes(x.status));
  const worth = (x: any) => (x.latestValuation ? x.latestValuation.valueMinor : x.declaredValue ? toMinor(x.declaredValue, a.currency) : 0);
  const chosen = usable.filter((x: any) => sel.includes(x.id)); const primary = chosen.filter((x: any) => isPrimary(x.type)); const extra = chosen.filter((x: any) => !isPrimary(x.type));
  const total = primary.reduce((t: number, x: any) => t + worth(x), 0);
  const ltv = total > 0 ? (a.amountMinor / total) * 100 : null; const max = info.maxLtvPct as number | null; const over = ltv !== null && !!max && ltv > max;
  const toggle = (id: string) => setSel((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  if (adding) return <CollateralDeclare allowedTypes={all} preferredTypes={preferred} onCancel={() => setAdding(false)} onDone={(asset: any) => { setAdding(false); q.reload(); if (asset?.id) setSel((c) => [...new Set([...c, asset.id])]); }} />;
  return (<div className="space-y-5"><ErrorAlert error={err} />
    <Alert tone="info" title={info.reason === 'SECURED_PRODUCT' ? 'This loan is secured' : 'An asset is needed for this amount'}>
      {info.reason === 'SECURED_PRODUCT' ? 'This loan is backed by an asset, so you need to tell us what you are offering.' : `Loans above ${formatMoney(info.thresholdMinor ?? 0, a.currency)} need an asset declared.`} We verify and value it after you submit. Nothing is taken from you, and the lender only has a claim on it until the loan is repaid.
      {preferred.length > 0 && <> <strong>Main security for this loan: {preferred.map(pretty).join(' or ')}.</strong> You can add any other asset alongside it as extra security.</>}
    </Alert>
    <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-ink-900">Your assets</h3><Button size="sm" variant="secondary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Declare an asset</Button></div>
    {q.loading ? <Spinner /> : !usable.length ? <div className="rounded-2xl border border-dashed border-ink-300 p-8 text-center"><Gem className="mx-auto h-7 w-7 text-ink-300" /><p className="mt-2 font-medium text-ink-800">No asset declared yet</p><p className="mx-auto mt-1 max-w-sm text-sm text-ink-500">Add the asset you want to put forward. You will add details and photos, and you can save and come back any time.</p><Button className="mt-4" onClick={() => setAdding(true)}>Declare an asset</Button></div>
      : <div className="grid gap-3 sm:grid-cols-2">{usable.map((x: any) => { const on = sel.includes(x.id); const prim = isPrimary(x.type); return (
        <button key={x.id} type="button" onClick={() => toggle(x.id)} aria-pressed={on} className={`rounded-2xl p-4 text-left ring-1 ring-inset transition hover:-translate-y-0.5 hover:shadow-md ${on ? 'bg-brand-50 ring-2 ring-brand-600' : 'bg-white ring-ink-200'}`}>
          <div className="flex items-start justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{pretty(x.type)} <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] ${prim ? 'bg-ok-50 text-ok-700' : 'bg-ink-100 text-ink-600'}`}>{prim ? 'Main security' : 'Extra security'}</span></p><span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${on ? 'bg-brand-600 text-white' : 'ring-1 ring-ink-300'}`}>{on ? '✓' : ''}</span></div>
          <p className="mt-1 font-semibold text-ink-900">{x.description}</p>
          <p className="mt-2 text-sm text-ink-600">{x.latestValuation ? `Valued at ${formatMoney(x.latestValuation.valueMinor, x.latestValuation.currency)}` : x.declaredValue ? `Your estimate: ${formatMoney(toMinor(x.declaredValue, a.currency), a.currency)}` : 'Awaiting valuation'}</p></button>); })}</div>}
    {sel.length > 0 && !primary.length && preferred.length > 0 && <Alert tone="warn">Select at least one {preferred.map(pretty).join(' or ').toLowerCase()} — that is the main security this loan is written against.</Alert>}
    {primary.length > 0 && ltv !== null && <div className={`rounded-2xl p-4 ring-1 ring-inset ${over ? 'bg-warn-50 ring-warn-600/30' : 'bg-ok-50 ring-ok-600/20'}`}>
      <div className="flex items-baseline justify-between"><p className="text-sm font-semibold text-ink-900">Loan-to-value</p><p className="font-display text-2xl font-semibold tabular-nums">{ltv.toFixed(0)}%</p></div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/70"><div className={`h-full rounded-full ${over ? 'bg-warn-600' : 'bg-ok-600'}`} style={{ width: `${Math.min(100, ltv)}%` }} /></div>
      <p className="mt-2 text-xs text-ink-600">{formatMoney(a.amountMinor, a.currency)} requested against about {formatMoney(total, a.currency)} of main security (based on your estimates until we value them).{extra.length ? ` ${extra.length} extra asset(s) support the application but are not counted here until they are valued.` : ''}{over ? ` This is above the ${max}% this loan allows, so we may ask for more security or a smaller amount. You can still continue.` : ''}</p></div>}
    <Nav back={back} busy={busy} resume={{ done, dirty, skip }} disabled={!sel.length || (preferred.length > 0 && !primary.length)} onNext={() => save({ assetIds: sel })} />
  </div>);
}

function ComplianceStep({ a, saved, back }: any) {
  const [v, setV] = React.useState<Dict>({ pepDeclaration: 'NO', ...(a.answers.COMPLIANCE_CHECKS ?? {}) });
  const { busy, err, save, done, skip } = useSave(a, 'COMPLIANCE_CHECKS', saved); const dirty = useDirty(v); const gate = useGate(complianceFields, v);
  return (<><ErrorAlert error={err} /><div className="mt-3"><FormFields fields={complianceFields} values={v} onChange={setV} errors={fieldErrors(err)} showAllErrors={gate.show} /></div><Nav back={back} busy={busy} resume={{ done, dirty, skip }} onNext={() => { if (gate.check()) save({ ...v, taxResidencyDeclared: !!v.taxResidencyDeclared, actingOnOwnBehalf: !!v.actingOnOwnBehalf, purposeOfLoanConfirmed: !!v.purposeOfLoanConfirmed }); }} /></>);
}

function ReviewStep({ a, saved, back }: any) {
  const { busy, err, save, done, skip } = useSave(a, 'REVIEW', saved); const [ok, setOk] = React.useState(done);
  const A = a.answers; const row = (k: string, v: any) => <div className="flex justify-between gap-4 border-b border-ink-100 py-1.5 text-sm" key={k}><span className="text-ink-500">{k}</span><span className="text-right font-medium">{v ?? '—'}</span></div>;
  return (<><ErrorAlert error={err} />
    <div className="mt-3 grid gap-6 md:grid-cols-2"><div><h3 className="mb-1 text-sm font-semibold">You</h3>{row('Name', `${A.PERSONAL_PROFILE?.legalFirstName ?? ''} ${A.PERSONAL_PROFILE?.legalLastName ?? ''}`)}{row('Date of birth', A.PERSONAL_PROFILE?.dateOfBirth)}{row('Address', A.RESIDENCY ? `${A.RESIDENCY.address.line1}, ${A.RESIDENCY.address.city} ${A.RESIDENCY.address.postalCode}` : '')}{row('ID document', A.IDENTITY ? `${A.IDENTITY.documentType?.replace(/_/g, ' ').toLowerCase()} ${A.IDENTITY.documentNumberMask ?? ''}` : '')}{row('National identifier', A.IDENTITY?.identifierMask)}</div>
      <div><h3 className="mb-1 text-sm font-semibold">Your finances</h3>{row('Employment', A.EMPLOYMENT?.status)}{A.COLLATERAL?.assetIds?.length ? row('Asset offered as security', `${A.COLLATERAL.assetIds.length} asset(s)`) : null}{row('Monthly income', A.FINANCIAL_PROFILE ? formatMoney((A.FINANCIAL_PROFILE.income ?? []).reduce((s: number, i: any) => s + (i.monthlyMinor ?? 0), 0), a.currency) : '')}{row('Debts listed', A.FINANCIAL_PROFILE?.liabilities?.length ?? 0)}{row('Payout account', A.FINANCIAL_PROFILE?.bank?.last4 ? `•••• ${A.FINANCIAL_PROFILE.bank.last4}` : 'on file')}{row('Documents uploaded', a.documents.length)}</div></div>
    <div className="mt-4"><Checkbox checked={ok} onChange={setOk} label="I confirm the information is complete and accurate" description="Giving false information may lead to refusal and, in some cases, legal consequences." /></div>
    <Nav back={back} busy={busy} resume={{ done: done && ok, dirty: false, skip }} disabled={!ok} onNext={() => save({ confirmedAccurate: true })} /></>);
}

function AgreementStep({ a, saved, back }: any) {
  const signed = (a.completedSteps ?? []).includes('AGREEMENT'); const [resign, setResign] = React.useState(false); const skipping = signed && !resign;
  const [doc, setDoc] = React.useState<any>(null); const [read, setRead] = React.useState(false); const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (skipping) return; api(`/me/applications/${a.id}/disclosures/CONSENT_RECORD`, { body: {} }).then(setDoc).catch(setErr); }, [a.id, skipping]);
  const sign = async () => {
    setBusy(true); setErr(null);
    try { await api(`/me/agreements/${doc.id}/acknowledge`, { body: {} }); const s = await api(`/me/agreements/${doc.id}/sign`, { body: { method: 'CLICKWRAP_STEP_UP' } }); sessionStorage.setItem(`sig-${a.id}`, s.signatureId); saved(); }
    catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  if (skipping) return (<><Alert tone="ok" title="Agreement already signed">You signed this application’s agreement earlier. You do not need to sign again.</Alert><div className="mt-4 flex items-center justify-between"><Button variant="secondary" onClick={back}>Back</Button><div className="flex gap-2"><Button variant="ghost" onClick={() => setResign(true)}>Read it again</Button><Button onClick={() => saved()}>Continue</Button></div></div></>);
  return (<><ErrorAlert error={err} />{!doc ? <Spinner /> : <div className="mt-3 max-h-96 overflow-auto rounded-lg bg-ink-50 p-4" onScroll={(e) => { const t = e.currentTarget; if (t.scrollTop + t.clientHeight >= t.scrollHeight - 8) setRead(true); }}><Markdown text={doc.markdown} /></div>}
    <Alert tone="info" title="Electronic signature">Signing requires an extra security confirmation (authenticator, passkey or text code). We record the exact version you signed, the time, and how you confirmed.</Alert>
    <Nav back={back} busy={busy} disabled={!doc || !read} onNext={sign} nextLabel="Sign electronically" /></>);
}

function SubmitStep({ a, back }: any) {
  const router = useRouter();
  const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false); const [ref, setRef] = React.useState<string | null>(null);
  const submit = async () => {
    setBusy(true); setErr(null);
    try { const r = await api(`/me/applications/${a.id}/submit`, { body: { agreementSignatureId: sessionStorage.getItem(`sig-${a.id}`) || undefined } }); setRef(r.reference); router.push(`/portal/applications/${a.id}`); }
    catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  return (<><ErrorAlert error={err} />{ref && <Alert tone="ok" title={`Submitted — reference ${ref}`} />}<p className="mt-2 text-sm text-ink-700">Everything is ready. After you submit we run identity, compliance and affordability checks. You will get a reference number and can track progress here.</p><Nav back={back} busy={busy} onNext={submit} nextLabel="Submit application" /></>);
}

function Submitted({ a }: { a: any }) {
  return (
    <div className="space-y-4">
      <div><p className="text-xs uppercase tracking-wide text-ink-500">Application {a.reference}</p><h1 className="text-xl font-semibold">{a.productName} · {formatMoney(a.amountMinor, a.currency)}</h1><div className="mt-2 flex items-center gap-2"><StatusBadge status={a.status} /><span className="text-sm text-ink-600">{a.customerStatus}</span></div></div>
      {a.status === 'OFFER_ISSUED' && <Alert tone="ok" title="Your offer is ready"><Link className="underline" href={`/portal/applications/${a.id}/offer`}>Review and accept your offer</Link></Alert>}
      {a.status === 'AWAITING_DOCUMENTS' && <Alert tone="warn" title="We need more from you">{a.openInformationRequests.flatMap((r: any) => r.items).map((i: any, k: number) => <p key={k}>• {i.text} — {i.reason}</p>)}{a.openInformationRequests.some((r: any) => r.items.some((i: any) => i.type === 'BANK_LINK')) && <p className="mt-2"><Link className="font-semibold underline" href="/portal/connect-bank">Connect your bank</Link></p>}{a.openInformationRequests.some((r: any) => r.items.some((i: any) => i.type === 'DOCUMENT')) && <Link className="underline" href="/portal/documents">Upload documents</Link>}</Alert>}
      {a.status === 'DECLINED' && a.decision && <Card title="About this decision"><p className="text-sm">We were unable to offer you credit. Main reasons:</p><ul className="mt-2 list-disc pl-5 text-sm">{a.decision.customerExplanation?.reasons?.map((r: any, i: number) => <li key={i}>{r.text}</li>)}</ul><p className="mt-3 text-sm font-medium">Your rights</p><ul className="list-disc pl-5 text-sm">{a.decision.customerExplanation?.rights?.map((r: string, i: number) => <li key={i}>{r}</li>)}</ul><p className="mt-3 text-sm">You can <Link className="text-brand-700 underline" href="/portal/messages">message us</Link> to ask for a person to review this decision.</p></Card>}
      {['READY_FOR_DISBURSEMENT', 'CONDITIONS_PENDING', 'OFFER_ACCEPTED'].includes(a.status) && <Alert tone="info" title="Final checks in progress">We are completing the last checks before paying out. We will notify you.</Alert>}
      <Card title="Timeline"><p className="text-sm text-ink-600">Status: {a.customerStatus}. We will notify you at every change. You can contact us any time using <Link className="text-brand-700 underline" href="/portal/messages">secure messages</Link>.</p></Card>
      <div className="flex gap-2"><Link href="/portal/applications"><Button variant="secondary">All applications</Button></Link></div>
    </div>
  );
}