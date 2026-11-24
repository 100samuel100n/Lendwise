'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, Input, PageHeader, Select, StatusBadge } from '@lending/ui';
import { Plus } from 'lucide-react';
import { ProductEditor } from '@/components/admin/ProductEditor';
import { useCan } from '@/lib/admin/auth';

const money = (minor: number, cur: string) => { try { return (Number(minor) / 100).toLocaleString('en', { style: 'currency', currency: cur, maximumFractionDigits: 0 }); } catch { return `${cur} ${Number(minor) / 100}`; } };

export default function Products() {
  const router = useRouter(); const p = useApi<any[]>('/admin/products'); const [open, setOpen] = React.useState(false); const can = useCan('product:write');
  const [q, setQ] = React.useState(''); const [cat, setCat] = React.useState(''); const [st, setSt] = React.useState(''); const [note, setNote] = React.useState<string | null>(null);
  const rows = (p.data ?? []).filter((r) => (!q || `${r.name} ${r.code}`.toLowerCase().includes(q.toLowerCase())) && (!cat || r.category === cat) && (!st || r.status === st));
  return (<>
    <PageHeader title="Loan products" subtitle="Create, edit, publish, suspend or delete loan products. Every product is sold across a whole country. Edits create a new version; live terms change only when a version is activated." actions={can && <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />New product</Button>} />
    {note && <Alert tone="info" onClose={() => setNote(null)}>{note}</Alert>}
    <div className="mb-3 grid gap-3 sm:grid-cols-3"><Input placeholder="Search by name or code" value={q} onChange={(e) => setQ(e.target.value)} /><Select value={cat} placeholder="All categories" options={['PERSONAL', 'BUSINESS', 'MORTGAGE', 'ASSET_BACKED', 'EDUCATION', 'INSTITUTIONAL'].map((v) => ({ value: v, label: v.replace('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) }))} onChange={(e) => setCat(e.target.value)} /><Select value={st} placeholder="All statuses" options={['DRAFT', 'PENDING_COMPLIANCE', 'APPROVED', 'ACTIVE', 'SUSPENDED', 'RETIRED'].map((v) => ({ value: v, label: v.replace('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) }))} onChange={(e) => setSt(e.target.value)} /></div>
    <Card padded={false}><DataTable rows={rows} empty="No products match." onRowClick={(r: any) => router.push(`/admin/products/${r.id}`)} columns={[
      { key: 'name', header: 'Product', render: (r: any) => <div><p className="font-medium text-ink-900">{r.name}</p><p className="text-xs text-ink-500">{r.code}</p></div> },
      { key: 'category', header: 'Category' },
      { key: 'range', header: 'Amount', render: (r: any) => `${money(r.minAmountMinor, r.currency)} – ${money(r.maxAmountMinor, r.currency)}` },
      { key: 'countries', header: 'Country', render: (r: any) => [...new Set(r.countries.map((c: any) => c.country))].map((c: any) => `${c}${r.countries.some((x: any) => x.country === c && x.enabled) ? ' ✓' : ''}`).join(' ') },
      { key: 'v', header: 'Latest version', render: (r: any) => (r.versions[0] ? `v${r.versions[0].version} · ${String(r.versions[0].status ?? '').toLowerCase().replace('_', ' ')}` : 'No version saved') },
      { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> }]} /></Card>
    <ProductEditor open={open} onClose={() => setOpen(false)} initial={null} onSaved={(r) => { if (r.reason) setNote(r.reason); router.push(`/admin/products/${r.id}`); }} />
  </>);
}