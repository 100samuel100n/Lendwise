'use client';
import * as React from 'react';
import { useApi, fmtDate } from '@lending/api-client';
import { Alert, Button, Card, DataTable, PageHeader, StatusBadge } from '@lending/ui';
import { JsonModal, useAction } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';

export default function Rates() {
  const rates = useApi<any[]>('/admin/reference-rates'); const pending = useApi<any[]>('/admin/rate-resets/pending');
  const act = useAction(() => { rates.reload(); pending.reload(); }); const canApply = useCan('loan:modify_terms');
  const [open, setOpen] = React.useState(false);
  return (<><PageHeader title="Reference rates & variable-rate resets" subtitle="Record published benchmark rates; the nightly job proposes resets with notice. Applying a reset needs two people." actions={<Button onClick={() => setOpen(true)}>Record rate</Button>} />
    {act.banner}
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Pending resets" padded={false}><DataTable rows={pending.data} empty="No resets pending" columns={[{ key: 'loanNumber', header: 'Loan' }, { key: 'c', header: 'Rate', render: (r: any) => `${r.currentRatePct.toFixed(4)}% → ${r.newRatePct.toFixed(4)}%` }, { key: 'e', header: 'Effective', render: (r: any) => fmtDate(r.effectiveDate) },
        { key: 'x', header: '', render: (r: any) => (canApply && r.due ? <button className="text-xs text-brand-700" onClick={() => act.run(`/admin/rate-resets/${r.id}/apply`)}>Apply</button> : <StatusBadge status={r.due ? 'DUE' : 'NOTICE'} />) }]} /></Card>
      <Card title="Recorded observations" padded={false}><DataTable rows={rates.data} empty="No rates recorded" columns={[{ key: 'name', header: 'Rate' }, { key: 'effectiveDate', header: 'Date', render: (r: any) => fmtDate(r.effectiveDate) }, { key: 'ratePct', header: '%', align: 'right', render: (r: any) => r.ratePct.toFixed(4) }, { key: 'source', header: 'Source' }]} /></Card>
    </div>
    <div className="mt-4"><Alert tone="info">A product's pricing policy names its reference rate and spread (and optional floor/cap and notice days). Observations cannot be overwritten once recorded.</Alert></div>
    <JsonModal open={open} onClose={() => setOpen(false)} title="Record reference rate" hint="ratePct is a percentage, e.g. 4.25" initial={{ name: 'SONIA', effectiveDate: new Date().toISOString().slice(0, 10), ratePct: 0, source: '' }} onSubmit={async (v) => { if (!v.source) delete v.source; return act.run('/admin/reference-rates', v); }} /></>);
}
