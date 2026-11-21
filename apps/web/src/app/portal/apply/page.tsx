'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, formatMoney, useApi } from '@lending/api-client';
import { CATEGORY_LABELS } from '@lending/shared';
import { Alert, Badge, Button, Card, ErrorAlert, Field, Input, Modal, MoneyInput, PageHeader, Select, Spinner, Textarea, useCountryMeta } from '@lending/ui';

export default function Apply() {
  const router = useRouter();
  const prof = useApi<any>('/me/profile'); const meta = { data: useCountryMeta(), loading: false }; const biz = useApi<any[]>('/me/businesses');
  const country = prof.data?.countryOfResidence ?? (meta.data ? undefined : undefined);
  const cinfo = meta.data?.find((c) => c.code === country);
  // default to what the customer already told us: the state/province saved on their address, else the one they picked on the site; they can still change it
  const [picked, setPicked] = React.useState<string | null>(null);
  const saved = React.useMemo(() => { let ls = ''; try { ls = localStorage.getItem('region') ?? ''; } catch { /* ignore */ } const a = prof.data?.addresses?.find((x: any) => x.kind === 'RESIDENTIAL') ?? prof.data?.addresses?.[0]; return a?.region || ls || ''; }, [prof.data]);
  const region = picked ?? saved; const setRegion = (r: string) => setPicked(r);
  const [cat, setCat] = React.useState('');
  const products = useApi<any[]>(country ? `/public/products?country=${country}${region ? `&region=${region}` : ''}${cat ? `&category=${cat}` : ''}` : null);
  const [sel, setSel] = React.useState<any>(null);
  const [f, setF] = React.useState<any>({}); const [err, setErr] = React.useState<ApiError | null>(null); const [busy, setBusy] = React.useState(false);
  const open = (p: any) => { setSel(p); setF({ amountMinor: Math.round((p.minAmountMinor + p.maxAmountMinor) / 4 / 1000) * 1000, termPeriods: Math.min(Math.max(12, p.minTermPeriods), p.maxTermPeriods), frequency: p.frequencies[0], purpose: '', applicantType: p.category === 'BUSINESS' ? 'BUSINESS' : 'INDIVIDUAL' }); setErr(null); };
  const start = async () => {
    setBusy(true); setErr(null);
    try { const a = await api('/me/applications', { body: { country, region: region || undefined, category: sel.category, productId: sel.id, amountMinor: f.amountMinor, currency: sel.currency, purpose: f.purpose, termPeriods: f.termPeriods, frequency: f.frequency, applicantType: f.applicantType, businessId: f.businessId || undefined } }); router.push(`/portal/applications/${a.id}`); }
    catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  if (prof.loading || meta.loading) return <Spinner />;
  return (
    <>
      <PageHeader title="Start an application" subtitle="Choose a loan. You can save and come back at any time." />
      {!country ? <Alert tone="warn" title="Complete your registration country">We could not determine your country. Please contact support.</Alert> : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            {(cinfo?.regions?.length ?? 0) > 0 && <div className="w-56"><Field label={cinfo?.regionLabel ?? 'Region'}><Select value={region} placeholder={`Whole country`} options={(cinfo?.regions ?? []).map((r: any) => ({ value: r.code, label: r.name }))} onChange={(e) => setRegion(e.target.value)} /></Field></div>}
            <div className="w-64"><Field label="Loan type"><Select value={cat} placeholder="All" options={Object.entries(CATEGORY_LABELS).map(([v, l]) => ({ value: v, label: l }))} onChange={(e) => setCat(e.target.value)} /></Field></div>
          </div>
          {products.loading ? <Spinner /> : !products.data?.length ? <Alert tone="info" title="No loans available yet">Nothing is currently open for {region ? (cinfo?.regions.find((r: any) => r.code === region)?.name ?? 'your location') : (cinfo?.name ?? 'your country')}{cat ? ' in this category' : ''}. We only open lending where all regulatory requirements are approved.</Alert> : (
            <div className="grid gap-4 md:grid-cols-2">{products.data.map((p) => (
              <Card key={p.id} title={<span className="flex items-center gap-2">{p.name}{p.secured && <Badge tone="info">Secured</Badge>}</span>} className="transition hover:-translate-y-0.5 hover:shadow-premium">
                <p className="line-clamp-2 min-h-[2.5rem] text-sm text-ink-600">{p.description}</p>
                <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-ink-50 p-3 text-center"><div><p className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">Borrow</p><p className="mt-0.5 text-sm font-semibold tabular-nums text-ink-900">{formatMoney(p.minAmountMinor, p.currency)}+</p></div><div><p className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">Up to</p><p className="mt-0.5 text-sm font-semibold tabular-nums text-ink-900">{formatMoney(p.maxAmountMinor, p.currency)}</p></div><div><p className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">Rate from</p><p className="mt-0.5 text-sm font-semibold tabular-nums text-brand-700">{p.representativeRatePct.toFixed(2)}%</p></div></div>
                <p className="mt-3 text-xs text-ink-500">{p.minTermPeriods}–{p.maxTermPeriods} repayments{p.regionsLimitedTo ? ' · limited to selected states' : ''}</p>
                <Button className="mt-4 w-full" onClick={() => open(p)}>Choose</Button>
              </Card>))}</div>)}
        </div>)}
      <Modal open={!!sel} onClose={() => setSel(null)} title={sel?.name ?? ''} size="md" footer={<><Button variant="secondary" onClick={() => setSel(null)}>Cancel</Button><Button loading={busy} onClick={start} disabled={!f.amountMinor || !f.purpose}>Continue</Button></>}>
        {sel && <div className="space-y-4"><ErrorAlert error={err} />
          <Field label="How much would you like to borrow?" hint={`${formatMoney(sel.minAmountMinor, sel.currency)} – ${formatMoney(sel.maxAmountMinor, sel.currency)}`}><MoneyInput currency={sel.currency} value={f.amountMinor} onChange={(v) => setF({ ...f, amountMinor: v })} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Number of repayments"><Input type="number" min={sel.minTermPeriods} max={sel.maxTermPeriods} value={f.termPeriods ?? ''} onChange={(e) => setF({ ...f, termPeriods: Number(e.target.value) })} /></Field>
            <Field label="Frequency"><Select value={f.frequency} options={sel.frequencies.map((x: string) => ({ value: x, label: x.replace(/_/g, ' ').toLowerCase() }))} onChange={(e) => setF({ ...f, frequency: e.target.value })} /></Field></div>
          <Field label="What is the loan for?"><Textarea rows={2} value={f.purpose} maxLength={300} onChange={(e) => setF({ ...f, purpose: e.target.value })} /></Field>
          {sel.category === 'BUSINESS' && <Field label="Business" hint="Create a business from the Profile page if it is not listed."><Select value={f.businessId ?? ''} placeholder="Select…" options={(biz.data ?? []).map((b) => ({ value: b.id, label: b.legalName }))} onChange={(e) => setF({ ...f, businessId: e.target.value })} /></Field>}
          <Alert tone="info">This does not affect your credit file. We will explain every step and show the full cost before you accept anything.</Alert></div>}
      </Modal>
    </>
  );
}