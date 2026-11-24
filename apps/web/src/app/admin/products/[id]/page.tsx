'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, ErrorAlert, Field, Input, Modal, PageHeader, Spinner, StatusBadge } from '@lending/ui';
import { Pencil, Trash2 } from 'lucide-react';
import { JsonModal, useAction } from '@/components/admin/Tools';
import { ProductEditor, newProductTemplate } from '@/components/admin/ProductEditor';
import { useCan, useMe } from '@/lib/admin/auth';

const money = (minor: number, cur: string) => { try { return (Number(minor) / 100).toLocaleString('en', { style: 'currency', currency: cur, maximumFractionDigits: 2 }); } catch { return `${cur} ${Number(minor) / 100}`; } };
const Stat = ({ l, v }: { l: string; v: React.ReactNode }) => <div className="rounded-xl bg-ink-50 p-3 ring-1 ring-inset ring-ink-100"><p className="text-xs text-ink-500">{l}</p><p className="mt-0.5 text-sm font-semibold text-ink-900">{v}</p></div>;

export default function Product({ params }: { params: { id: string } }) {
  const router = useRouter(); const { me } = useMe(); const isSuper = !!me?.roles.includes('SUPER_ADMIN');
  const p = useApi<any>(`/admin/products/${params.id}`); const act = useAction(() => p.reload()); const [ref, setRef] = React.useState(''); const [editing, setEditing] = React.useState(false); const [tiers, setTiers] = React.useState(false);
  const [del, setDel] = React.useState(false); const [delReason, setDelReason] = React.useState(''); const [delBusy, setDelBusy] = React.useState(false); const [delErr, setDelErr] = React.useState<ApiError | null>(null); const [note, setNote] = React.useState<string | null>(null);
  const canW = useCan('product:write'); const canA = useCan('product:approve');
  if (!p.data) return <Spinner />; const d = p.data;
  const live = d.versions.find((v: any) => v.status === 'ACTIVE'); const shown = live ?? d.versions[0]; const c = shown?.config ?? {};
  const markets = [...new Set(d.countries.map((x: any) => x.country))] as string[];
  const doDelete = async () => { setDelBusy(true); setDelErr(null); try { await api(`/admin/products/${d.id}/delete`, { body: { reason: delReason || 'Deleted by admin' } }); router.push('/admin/products'); } catch (e) { setDelErr(e as ApiError); } finally { setDelBusy(false); } };
  return (<>
    <PageHeader title={d.name} subtitle={`${d.code} · ${d.category} · ${d.currency}`} actions={<>
      {canW && <Button onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />Edit</Button>}
      {canW && <Button variant="secondary" onClick={() => setTiers(true)}>Pricing policy</Button>}
      {canA && d.status === 'ACTIVE' && <Button variant="secondary" onClick={() => act.run(`/admin/products/${d.id}/status`, { status: 'SUSPENDED', reason: 'Manual suspension' })}>Suspend</Button>}
      {canA && (d.status === 'SUSPENDED' || d.status === 'RETIRED') && d.activeVersionId && <Button variant="secondary" onClick={() => act.run(`/admin/products/${d.id}/status`, { status: 'ACTIVE', reason: 'Resumed by admin' })}>Resume</Button>}
      {canA && d.status !== 'RETIRED' && <Button variant="secondary" onClick={() => act.run(`/admin/products/${d.id}/status`, { status: 'RETIRED', reason: 'Retired by admin' })}>Retire</Button>}
      {canA && <Button variant="danger" onClick={() => { setDel(true); setDelErr(null); }}><Trash2 className="h-4 w-4" />Delete</Button>}</>} />
    {act.banner}{note && <Alert tone="info" onClose={() => setNote(null)}>{note}</Alert>}
    <div className="mb-4 flex items-center gap-2"><StatusBadge status={d.status} /><span className="text-xs text-ink-500">{live ? `Showing the live version (v${live.version})` : 'Not live yet — showing the latest draft'}</span></div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Stat l="Amount" v={c.minAmountMinor ? `${money(c.minAmountMinor, d.currency)} – ${money(c.maxAmountMinor, d.currency)}` : '—'} />
      <Stat l="Term" v={c.minTermPeriods ? `${c.minTermPeriods}–${c.maxTermPeriods} repayments` : '—'} />
      <Stat l="Rate" v={c.baseRatePct !== undefined ? `${c.baseRatePct}% ${String(c.rateType ?? '').toLowerCase()}` : '—'} />
      <Stat l="Sold in" v={markets.length ? `${markets.join(', ')} (whole country)` : '—'} />
    </div>
    <Card title="Versions" className="mt-4" padded={false}><DataTable rows={d.versions} columns={[{ key: 'version', header: 'v' }, { key: 'status', header: 'Status', render: (v: any) => <StatusBadge status={v.status} /> }, { key: 'legalReviewRef', header: 'Legal review ref' }, { key: 'min', header: 'Minimum', render: (v: any) => money(v.config.minAmountMinor, d.currency) }, { key: 'rate', header: 'Base rate', render: (v: any) => `${v.config.baseRatePct}% ${v.config.rateType}` }, { key: 'act', header: '', render: (v: any) => <div className="flex items-center gap-1">
      {v.status === 'DRAFT' && canW && <Button size="sm" variant="secondary" onClick={() => act.run(`/admin/product-versions/${v.id}/submit`)}>Submit to compliance</Button>}
      {(v.status === 'PENDING_COMPLIANCE' || (v.status === 'DRAFT' && isSuper)) && canA && <><Input className="w-44" placeholder="Legal review ref" value={ref} onChange={(e) => setRef(e.target.value)} /><Button size="sm" disabled={ref.trim().length < 3} onClick={async () => { if (v.status === 'DRAFT') await act.run(`/admin/product-versions/${v.id}/submit`); await act.run(`/admin/product-versions/${v.id}/approve`, { legalReviewRef: ref }); }}>Approve</Button></>}
      {v.status === 'APPROVED' && canA && <Button size="sm" onClick={() => act.run(`/admin/product-versions/${v.id}/activate`)}>Activate</Button>}</div> }]} /></Card>
    <Alert tone="info">{isSuper ? 'As a super admin you can approve and activate your own versions. You also need an ACTIVE compliance profile for the product category in the country.' : 'Approver must differ from the author; activation must differ from the approver, and requires an ACTIVE compliance profile for the product category in the country.'}</Alert>
    <Card title="Pricing policies" className="mt-4" padded={false}><DataTable rows={d.pricingPolicies} empty="Base rate applies" columns={[{ key: 'version', header: 'v' }, { key: 'status', header: 'Status', render: (v: any) => <StatusBadge status={v.status} /> }, { key: 'tiers', header: 'Tiers', render: (v: any) => v.tiers.map((t: any) => `${t.riskBand}:${t.annualRatePct}%`).join(' ') }, { key: 'a', header: '', render: (v: any) => v.status === 'DRAFT' && canA ? <Button size="sm" onClick={() => act.run(`/admin/pricing-policies/${v.id}/approve`)}>Approve</Button> : null }]} /></Card>

    <ProductEditor open={editing} onClose={() => setEditing(false)} initial={{ ...(d.versions[0]?.config ?? newProductTemplate(d.productType)), code: d.code, name: d.versions[0]?.config?.name ?? d.name, category: d.category, currency: d.currency, countries: [...new Set((d.countries ?? []).map((c: any) => c.country))].length ? [...new Set((d.countries ?? []).map((c: any) => c.country))] : d.versions[0]?.config?.countries ?? [], ...(d.versions[0] ? {} : { minAmountMinor: Number(d.minAmountMinor) || undefined, maxAmountMinor: Number(d.maxAmountMinor) || undefined }) }} productId={d.id} onSaved={(r) => { if (r.reason) setNote(r.reason); else if (r.published) setNote('Saved and published. The change is live.'); p.reload(); }} />
    <JsonModal open={tiers} onClose={() => setTiers(false)} title="Draft pricing policy" hint="riskBand matches the credit scorecard bands; rates must come from approved pricing policy." initial={{ tiers: [{ riskBand: 'A', annualRatePct: 0 }] }} onSubmit={async (v) => { await api(`/admin/products/${d.id}/pricing-policies`, { body: v }); p.reload(); }} />
    <Modal open={del} onClose={() => setDel(false)} title="Delete this product?" size="md" footer={<><Button variant="secondary" onClick={() => setDel(false)}>Cancel</Button><Button variant="danger" loading={delBusy} onClick={doDelete}>Delete permanently</Button></>}>
      <ErrorAlert error={delErr} />
      <p className="text-sm text-ink-700"><b>{d.name}</b> ({d.code}) and all its versions will be removed for good. This only works if nobody has applied for or borrowed on it; otherwise use <b>Retire</b>, which hides it from customers and keeps the history.</p>
      <div className="mt-3"><Field label="Reason (kept in the audit log)"><Input value={delReason} onChange={(e) => setDelReason(e.target.value)} placeholder="e.g. Created by mistake" /></Field></div>
    </Modal>
  </>);
}