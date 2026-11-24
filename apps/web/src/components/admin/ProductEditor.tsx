'use client';
import * as React from 'react';
import { api, ApiError } from '@lending/api-client';
import { COUNTRIES, COUNTRY_BY_CODE, DOCUMENT_KINDS, INTEREST_METHODS, PRODUCT_CATEGORIES, PRODUCT_TYPES, RATE_TYPES, REPAYMENT_FREQUENCIES, REPAYMENT_STRUCTURES } from '@lending/shared';
import { Alert, Button, Checkbox, ErrorAlert, Field, Input, Modal, MoneyInput, Select, Tabs, Textarea } from '@lending/ui';
import { Plus, Trash2 } from 'lucide-react';
import { useMe } from '@/lib/admin/auth';

/**
 * Full product editor: create a product or edit an existing one without touching JSON.
 * Editing never changes a live version in place — it saves a NEW version (the audit-safe way). A super admin who supplies a legal-review
 * reference can save-and-publish in one step; everyone else saves a draft that goes through the normal approval flow.
 * Products are sold country-wide: there are no state/province restrictions.
 */
const h = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
const opts = (a: readonly string[]) => a.map((v) => ({ value: v, label: h(v) }));
const num = (v: string) => (v === '' ? undefined : Number(v));

export const newProductTemplate = (typeCode = 'PERSONAL_MEDIUM_TERM') => {
  const t = PRODUCT_TYPES.find((x) => x.code === typeCode) ?? PRODUCT_TYPES[0];
  return {
    code: '', productType: t.code, name: t.name, category: t.category, description: '', countries: [] as string[], currency: 'USD',
    minAmountMinor: 1000, maxAmountMinor: 2500000, minTermPeriods: 1, maxTermPeriods: 60, allowedFrequencies: ['MONTHLY'], repaymentStructure: t.structure, interestMethod: 'ANNUITY', rateType: 'FIXED', dayCount: 'ACT_365',
    baseRatePct: 10, balloonAllowed: false, secured: t.secured, collateralTypes: t.collateralTypes, maxLtvPct: t.secured ? 80 : undefined,
    fees: [] as any[], earlyRepayment: { allowed: true, feeType: 'NONE' }, lateFee: { type: 'NONE' }, allocationOrder: ['PENALTY', 'FEE', 'TAX', 'INTEREST', 'PRINCIPAL'], affordabilityPolicy: {}, approvalAuthority: 'UNDERWRITER', automatedDecisioningAllowed: false,
    delinquencyPolicy: { dueSoonDays: 5, pastDueFromDays: 1, delinquentFromDays: 30, defaultFromDays: 90 }, hardshipPolicy: { enabled: true, options: ['PAYMENT_HOLIDAY'] }, requiredDocuments: [] as any[], offerValidityDays: 14,
  } as Record<string, any>;
};

export function ProductEditor({ open, onClose, initial, productId, onSaved }: { open: boolean; onClose: () => void; initial: Record<string, any> | null; productId?: string; onSaved: (r: { id: string; published?: boolean; reason?: string }) => void }) {
  const { me } = useMe(); const isSuper = !!me?.roles.includes('SUPER_ADMIN'); const editing = !!productId;
  const [cfg, setCfg] = React.useState<Record<string, any>>({}); const [tab, setTab] = React.useState('general'); const [ref, setRef] = React.useState('');
  const [busy, setBusy] = React.useState<'draft' | 'publish' | null>(null); const [err, setErr] = React.useState<ApiError | null>(null); const [jsonText, setJsonText] = React.useState(''); const [jsonErr, setJsonErr] = React.useState('');
  const [q, setQ] = React.useState('');
  React.useEffect(() => { if (!open) return; const { regions: _r, ...rest } = (initial ?? newProductTemplate()) as any; setCfg(rest); setTab('general'); setErr(null); setJsonErr(''); setRef(''); setQ(''); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch: Record<string, any>) => setCfg((c) => ({ ...c, ...patch }));
  const cur = cfg.currency ?? 'USD';

  const toggleCountry = (code: string) => {
    const has = (cfg.countries ?? []).includes(code); const next = has ? cfg.countries.filter((x: string) => x !== code) : [...(cfg.countries ?? []), code];
    set({ countries: next, ...(next.length && !has && !cfg.countries?.length ? { currency: COUNTRY_BY_CODE[code].currency } : {}), ...(cfg.category === 'PERSONAL' && next.length === 1 && (!cfg.code || /^[A-Z]{2}_PERSONAL$/.test(cfg.code)) ? { code: `${next[0]}_PERSONAL` } : {}) });
  };
  const changeType = (code: string) => { const t = PRODUCT_TYPES.find((x) => x.code === code); if (!t) return; set({ productType: code, category: t.category, secured: t.secured, repaymentStructure: t.structure, collateralTypes: t.collateralTypes, maxLtvPct: t.secured ? cfg.maxLtvPct ?? 80 : undefined, ...(editing ? {} : { name: t.name }) }); };

  const save = async (publish: boolean) => {
    setBusy(publish ? 'publish' : 'draft'); setErr(null);
    try {
      const body = { ...cfg, code: String(cfg.code ?? '').toUpperCase() };
      let r: any;
      if (publish) r = await api(editing ? `/admin/products/${productId}/revise` : '/admin/products/create-and-publish', { body: { config: body, legalReviewRef: ref.trim() } });
      else r = editing ? await api(`/admin/products/${productId}/versions`, { body }) : await api('/admin/products', { body });
      onSaved({ id: editing ? productId! : r.id, published: r.published, reason: r.reason }); onClose();
    } catch (e) { setErr(e as ApiError); } finally { setBusy(null); }
  };

  const applyJson = () => { try { const v = JSON.parse(jsonText); const { regions: _r, ...rest } = v; setCfg(rest); setJsonErr(''); setTab('general'); } catch (e) { setJsonErr('Invalid JSON: ' + (e as Error).message); } };
  const setFee = (i: number, patch: any) => set({ fees: cfg.fees.map((f: any, j: number) => (j === i ? { ...f, ...patch } : f)) });
  const setDoc = (i: number, patch: any) => set({ requiredDocuments: cfg.requiredDocuments.map((d: any, j: number) => (j === i ? { ...d, ...patch } : d)) });
  const toggleFreq = (f: string) => set({ allowedFrequencies: cfg.allowedFrequencies?.includes(f) ? cfg.allowedFrequencies.filter((x: string) => x !== f) : [...(cfg.allowedFrequencies ?? []), f] });
  const lockedCurrency = cfg.countries?.length ? COUNTRY_BY_CODE[cfg.countries[0]]?.currency : null;
  const list = COUNTRIES.filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()) || c.code.toLowerCase() === q.toLowerCase());
  const minMajor = (cfg.minAmountMinor ?? 0) / 100;

  return (
    <Modal open={open} onClose={onClose} size="xl" title={editing ? `Edit product — ${cfg.name ?? ''}` : 'New loan product'}
      footer={<div className="flex w-full flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">{isSuper && <div className="flex flex-wrap items-center gap-2"><Input className="max-w-xs" placeholder="Legal review reference (to publish now)" value={ref} onChange={(e) => setRef(e.target.value)} aria-label="Legal review reference" /><span className="text-xs text-ink-500">Enter a reference to publish immediately.</span></div>}</div>
        <div className="flex gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="secondary" loading={busy === 'draft'} disabled={!!busy} onClick={() => save(false)}>{editing ? 'Save as new draft version' : 'Save as draft'}</Button>{isSuper && <Button loading={busy === 'publish'} disabled={!!busy || ref.trim().length < 3} onClick={() => save(true)}>{editing ? 'Save & publish' : 'Create & publish'}</Button>}</div>
      </div>}>
      <ErrorAlert error={err} />
      {!!(err as any)?.extra?.problems?.length && <Alert tone="bad" title="Please fix">{<ul className="list-disc pl-4">{(err as any).extra.problems.map((p: string, i: number) => <li key={i}>{p}</li>)}</ul>}</Alert>}
      {editing && <Alert tone="info">Saving creates a <b>new version</b>; the live version keeps running until the new one is approved and activated{isSuper ? ' (or you publish it now)' : ''}. Existing loans keep the terms they were sold under.</Alert>}
      <div className="mt-3"><Tabs value={tab} onChange={(k) => { if (k === 'json') setJsonText(JSON.stringify(cfg, null, 2)); setTab(k); }} tabs={[{ key: 'general', label: 'General' }, { key: 'terms', label: 'Amounts & terms' }, { key: 'pricing', label: 'Pricing & fees' }, { key: 'req', label: 'Requirements' }, { key: 'json', label: 'Advanced (JSON)' }]} /></div>

      <div className="mt-4 space-y-4">
        {tab === 'general' && <>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Product type" hint="Sets the category and defaults."><Select value={cfg.productType ?? ''} options={PRODUCT_TYPES.map((t) => ({ value: t.code, label: `${h(t.category)} — ${t.name}` }))} onChange={(e) => changeType(e.target.value)} /></Field>
            <Field label="Code" required hint={editing && cfg.category !== 'PERSONAL' ? 'The code cannot be changed after creation.' : editing ? 'You can rename personal-loan codes, e.g. one per country (US_PERSONAL, KE_PERSONAL). Must be unique; past versions and loans keep the code they were created with.' : 'Unique, capitals/numbers/underscore, e.g. US_PERSONAL'}><Input value={cfg.code ?? ''} disabled={editing && cfg.category !== 'PERSONAL'} maxLength={60} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })} placeholder="US_PERSONAL" /></Field>
            <Field label="Name shown to customers" required><Input value={cfg.name ?? ''} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Category"><Select value={cfg.category ?? ''} options={opts(PRODUCT_CATEGORIES)} onChange={(e) => set({ category: e.target.value })} /></Field>
          </div>
          <Field label="Description"><Textarea rows={3} maxLength={2000} value={cfg.description ?? ''} onChange={(e) => set({ description: e.target.value })} /></Field>
          <div>
            <div className="flex flex-wrap items-end justify-between gap-2"><div><p className="text-sm font-medium text-ink-800">Countries <span className="text-bad-600">*</span></p><p className="text-xs text-ink-500">Sold across the <b>whole country</b> — there are no state-specific products. All countries on one product must share a currency{lockedCurrency ? ` (${lockedCurrency})` : ''}.</p></div><Input className="max-w-[12rem]" placeholder="Search countries" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <div className="mt-2 grid max-h-52 gap-1 overflow-y-auto rounded-xl p-2 ring-1 ring-inset ring-ink-200 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((c) => { const on = (cfg.countries ?? []).includes(c.code); const blocked = !on && !!lockedCurrency && c.currency !== lockedCurrency; return <label key={c.code} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${blocked ? 'opacity-40' : 'cursor-pointer hover:bg-ink-50'}`}><input type="checkbox" className="h-4 w-4 rounded border-ink-300 text-brand-600" checked={on} disabled={blocked} onChange={() => toggleCountry(c.code)} />{c.name}<span className="ml-auto text-xs text-ink-400">{c.currency}</span></label>; })}
            </div>
            {!!cfg.countries?.length && <p className="mt-1 text-xs text-ink-600">Selected: {cfg.countries.join(', ')} · currency {cur}</p>}
          </div>
        </>}

        {tab === 'terms' && <>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Minimum amount" required hint={cur === 'USD' && minMajor > 0 ? `Customers can borrow from ${minMajor.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}.` : undefined}><MoneyInput key={'min' + cur} currency={cur} value={cfg.minAmountMinor} onChange={(v) => set({ minAmountMinor: v ?? 0 })} /></Field>
            <Field label="Maximum amount" required><MoneyInput key={'max' + cur} currency={cur} value={cfg.maxAmountMinor} onChange={(v) => set({ maxAmountMinor: v ?? 0 })} /></Field>
            <Field label="Minimum term (repayments)" required><Input type="number" min={1} value={cfg.minTermPeriods ?? ''} onChange={(e) => set({ minTermPeriods: num(e.target.value) })} /></Field>
            <Field label="Maximum term (repayments)" required><Input type="number" min={1} value={cfg.maxTermPeriods ?? ''} onChange={(e) => set({ maxTermPeriods: num(e.target.value) })} /></Field>
            <Field label="Repayment structure"><Select value={cfg.repaymentStructure} options={opts(REPAYMENT_STRUCTURES)} onChange={(e) => set({ repaymentStructure: e.target.value })} /></Field>
            <Field label="Interest method"><Select value={cfg.interestMethod} options={opts(INTEREST_METHODS)} onChange={(e) => set({ interestMethod: e.target.value })} /></Field>
            <Field label="Longest interest-only period (repayments)"><Input type="number" min={0} value={cfg.interestOnlyPeriodsMax ?? ''} onChange={(e) => set({ interestOnlyPeriodsMax: num(e.target.value) })} /></Field>
            <Field label="Offer valid for (days)"><Input type="number" min={1} max={90} value={cfg.offerValidityDays ?? 14} onChange={(e) => set({ offerValidityDays: num(e.target.value) ?? 14 })} /></Field>
          </div>
          <div><p className="mb-1 text-sm font-medium text-ink-800">Repayment frequencies</p><div className="flex flex-wrap gap-x-5 gap-y-2">{REPAYMENT_FREQUENCIES.map((f) => <label key={f} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 rounded border-ink-300 text-brand-600" checked={cfg.allowedFrequencies?.includes(f) ?? false} onChange={() => toggleFreq(f)} />{h(f)}</label>)}</div></div>
          <div className="grid gap-4 md:grid-cols-2"><Checkbox label="Balloon payment allowed" checked={!!cfg.balloonAllowed} onChange={(v) => set({ balloonAllowed: v })} /><Checkbox label="Secured by collateral" checked={!!cfg.secured} onChange={(v) => set({ secured: v })} /></div>
          {!cfg.secured && <Field label={`Ask for an asset above this amount (${cur})`} hint="Unsecured loans larger than this get an extra application step where the customer declares an asset. Leave empty for no threshold."><MoneyInput key={'thr' + cur} currency={cur} value={cfg.collateralThresholdMinor} onChange={(v) => set({ collateralThresholdMinor: v || undefined })} /></Field>}
          {cfg.secured && <Field label="Maximum loan-to-value (%)"><Input type="number" min={0} max={200} value={cfg.maxLtvPct ?? ''} onChange={(e) => set({ maxLtvPct: num(e.target.value) })} /></Field>}
        </>}

        {tab === 'pricing' && <>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Interest rate (% a year)" required><Input type="number" step="0.01" min={0} value={cfg.baseRatePct ?? ''} onChange={(e) => set({ baseRatePct: num(e.target.value) ?? 0 })} /></Field>
            <Field label="Rate type"><Select value={cfg.rateType} options={opts(RATE_TYPES)} onChange={(e) => set({ rateType: e.target.value })} /></Field>
            <Field label="Rate spread (%)" hint="Variable rates only"><Input type="number" step="0.01" value={cfg.rateSpreadPct ?? ''} onChange={(e) => set({ rateSpreadPct: num(e.target.value) })} /></Field>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between"><p className="text-sm font-medium text-ink-800">Fees</p><Button size="sm" variant="secondary" onClick={() => set({ fees: [...(cfg.fees ?? []), { code: `FEE${(cfg.fees?.length ?? 0) + 1}`, name: 'Arrangement fee', kind: 'PERCENT_OF_PRINCIPAL', pct: 1, timing: 'UPFRONT_DEDUCTED', taxable: false }] })}><Plus className="h-4 w-4" />Add fee</Button></div>
            {!(cfg.fees?.length) && <p className="rounded-xl bg-ink-50 p-3 text-sm text-ink-500">No fees. Customers pay interest only.</p>}
            <div className="space-y-2">{(cfg.fees ?? []).map((f: any, i: number) => (
              <div key={i} className="grid items-end gap-2 rounded-xl p-3 ring-1 ring-inset ring-ink-200 md:grid-cols-[1.3fr_1.2fr_1fr_1.2fr_auto]">
                <Field label="Name"><Input value={f.name} onChange={(e) => setFee(i, { name: e.target.value })} /></Field>
                <Field label="Type"><Select value={f.kind} options={opts(['FIXED', 'PERCENT_OF_PRINCIPAL', 'RECURRING_PER_INSTALLMENT'])} onChange={(e) => setFee(i, { kind: e.target.value })} /></Field>
                {f.kind === 'PERCENT_OF_PRINCIPAL' ? <Field label="Percent"><Input type="number" step="0.01" min={0} max={100} value={f.pct ?? ''} onChange={(e) => setFee(i, { pct: num(e.target.value) })} /></Field> : <Field label="Amount"><MoneyInput key={'fee' + i + cur} currency={cur} value={f.amountMinor} onChange={(v) => setFee(i, { amountMinor: v })} /></Field>}
                <Field label="When charged"><Select value={f.timing} options={opts(['UPFRONT_DEDUCTED', 'UPFRONT_PAID', 'FINANCED', 'RECURRING'])} onChange={(e) => setFee(i, { timing: e.target.value })} /></Field>
                <Button size="sm" variant="ghost" aria-label="Remove fee" onClick={() => set({ fees: cfg.fees.filter((_: any, j: number) => j !== i) })}><Trash2 className="h-4 w-4 text-bad-600" /></Button>
              </div>))}</div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-xl p-3 ring-1 ring-inset ring-ink-200"><Checkbox label="Early repayment allowed" checked={!!cfg.earlyRepayment?.allowed} onChange={(v) => set({ earlyRepayment: { ...cfg.earlyRepayment, allowed: v } })} />
              {cfg.earlyRepayment?.allowed && <><Field label="Early repayment fee"><Select value={cfg.earlyRepayment?.feeType ?? 'NONE'} options={opts(['NONE', 'PCT_OF_PREPAID', 'FIXED'])} onChange={(e) => set({ earlyRepayment: { ...cfg.earlyRepayment, feeType: e.target.value } })} /></Field>
                {cfg.earlyRepayment?.feeType === 'PCT_OF_PREPAID' && <Field label="Percent of amount prepaid"><Input type="number" step="0.01" value={cfg.earlyRepayment?.pct ?? ''} onChange={(e) => set({ earlyRepayment: { ...cfg.earlyRepayment, pct: num(e.target.value) } })} /></Field>}
                {cfg.earlyRepayment?.feeType === 'FIXED' && <Field label="Fixed fee"><MoneyInput key={'er' + cur} currency={cur} value={cfg.earlyRepayment?.fixedMinor} onChange={(v) => set({ earlyRepayment: { ...cfg.earlyRepayment, fixedMinor: v } })} /></Field>}</>}</div>
            <div className="space-y-2 rounded-xl p-3 ring-1 ring-inset ring-ink-200"><Field label="Late payment fee"><Select value={cfg.lateFee?.type ?? 'NONE'} options={opts(['NONE', 'FIXED', 'PCT_OF_OVERDUE'])} onChange={(e) => set({ lateFee: { ...cfg.lateFee, type: e.target.value } })} /></Field>
              {cfg.lateFee?.type === 'FIXED' && <Field label="Fixed amount"><MoneyInput key={'lf' + cur} currency={cur} value={cfg.lateFee?.fixedMinor} onChange={(v) => set({ lateFee: { ...cfg.lateFee, fixedMinor: v } })} /></Field>}
              {cfg.lateFee?.type === 'PCT_OF_OVERDUE' && <Field label="Percent of overdue amount"><Input type="number" step="0.01" value={cfg.lateFee?.pct ?? ''} onChange={(e) => set({ lateFee: { ...cfg.lateFee, pct: num(e.target.value) } })} /></Field>}
              {cfg.lateFee?.type !== 'NONE' && <Field label="Grace period (days)"><Input type="number" min={0} value={cfg.lateFee?.graceDays ?? ''} onChange={(e) => set({ lateFee: { ...cfg.lateFee, graceDays: num(e.target.value) } })} /></Field>}</div>
          </div>
        </>}

        {tab === 'req' && <>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Who approves applications"><Select value={cfg.approvalAuthority} options={opts(['UNDERWRITER', 'SENIOR_UNDERWRITER', 'BUSINESS_CREDIT', 'MORTGAGE_UNDERWRITING', 'AUTOMATED_STANDARD'])} onChange={(e) => set({ approvalAuthority: e.target.value })} /></Field>
            <Field label="Maximum debt-to-income (%)"><Input type="number" min={0} value={cfg.affordabilityPolicy?.maxDtiPct ?? ''} onChange={(e) => set({ affordabilityPolicy: { ...(cfg.affordabilityPolicy ?? {}), maxDtiPct: num(e.target.value) } })} /></Field>
            <Field label="Cooling-off period (days)"><Input type="number" min={0} max={60} value={cfg.coolingOffDays ?? ''} onChange={(e) => set({ coolingOffDays: num(e.target.value) })} /></Field>
            <div className="pt-6"><Checkbox label="Offer hardship relief" checked={!!cfg.hardshipPolicy?.enabled} onChange={(v) => set({ hardshipPolicy: { ...cfg.hardshipPolicy, enabled: v, options: cfg.hardshipPolicy?.options?.length ? cfg.hardshipPolicy.options : ['PAYMENT_HOLIDAY'] } })} /></div>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between"><p className="text-sm font-medium text-ink-800">Documents customers must provide</p><Button size="sm" variant="secondary" onClick={() => set({ requiredDocuments: [...(cfg.requiredDocuments ?? []), { kind: 'BANK_STATEMENT', reason: 'To confirm income and commitments', optional: false }] })}><Plus className="h-4 w-4" />Add document</Button></div>
            {!(cfg.requiredDocuments?.length) && <p className="rounded-xl bg-ink-50 p-3 text-sm text-ink-500">No extra documents. (Identity documents and the facial check are always required.)</p>}
            <div className="space-y-2">{(cfg.requiredDocuments ?? []).map((d: any, i: number) => (
              <div key={i} className="grid items-end gap-2 rounded-xl p-3 ring-1 ring-inset ring-ink-200 md:grid-cols-[1.2fr_2fr_auto_auto]">
                <Field label="Document"><Select value={d.kind} options={opts(DOCUMENT_KINDS.filter((k) => !k.startsWith('SELFIE') && !k.startsWith('GOVERNMENT_ID')))} onChange={(e) => setDoc(i, { kind: e.target.value })} /></Field>
                <Field label="Why we ask (shown to the customer)"><Input value={d.reason} maxLength={300} onChange={(e) => setDoc(i, { reason: e.target.value })} /></Field>
                <div className="pb-2"><Checkbox label="Optional" checked={!!d.optional} onChange={(v) => setDoc(i, { optional: v })} /></div>
                <Button size="sm" variant="ghost" aria-label="Remove document" onClick={() => set({ requiredDocuments: cfg.requiredDocuments.filter((_: any, j: number) => j !== i) })}><Trash2 className="h-4 w-4 text-bad-600" /></Button>
              </div>))}</div>
          </div>
        </>}

        {tab === 'json' && <>
          <Alert tone="warn">For fields not on the other tabs (eligibility rules, stress tests, delinquency timings, templates). Click <b>Apply JSON</b> to bring changes back into the form.</Alert>
          {jsonErr && <Alert tone="bad">{jsonErr}</Alert>}
          <Textarea rows={18} className="font-mono text-xs" spellCheck={false} value={jsonText} onChange={(e) => setJsonText(e.target.value)} />
          <Button variant="secondary" onClick={applyJson}>Apply JSON</Button>
        </>}
      </div>
    </Modal>
  );
}