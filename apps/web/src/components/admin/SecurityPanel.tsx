'use client';
import * as React from 'react';
import { useApi, formatMoney } from '@lending/api-client';
import { Card, DataTable, StatusBadge } from '@lending/ui';
import { JsonModal, useAction } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';

/** Guarantors and pledged collateral for one application — shown on the application page. */
export function SecurityPanel({ applicationId, currency }: { applicationId: string; currency: string }) {
  const g = useApi<any[]>(`/admin/applications/${applicationId}/guarantors`); const c = useApi<any[]>(`/admin/collateral?applicationId=${applicationId}`);
  const act = useAction(() => g.reload()); const canVerify = useCan('verification:decide');
  const [target, setTarget] = React.useState<any>(null);
  return (<div className="grid gap-4 lg:grid-cols-2">
    <Card title="Guarantors" padded={false}>{act.banner}<DataTable rows={g.data} empty="No guarantors" columns={[{ key: 'fullName', header: 'Name' }, { key: 'email', header: 'Email' }, { key: 'status', header: 'Status', render: (x: any) => <StatusBadge status={x.status} /> },
      { key: 'x', header: '', render: (x: any) => canVerify && x.status === 'CONSENTED' && <button className="text-xs text-brand-700" onClick={() => setTarget(x)}>Verify</button> }]} /></Card>
    <Card title="Collateral" padded={false}><DataTable rows={c.data} empty="No collateral linked" columns={[{ key: 'description', header: 'Asset' }, { key: 'v', header: 'Value', align: 'right', render: (a: any) => (a.latestValuation ? formatMoney(a.latestValuation.valueMinor, a.latestValuation.currency) : '—') }, { key: 'l', header: 'LTV', render: (a: any) => a.liens.find((l: any) => l.applicationId === applicationId)?.ltvAtOriginationPct ?? '—' }, { key: 's', header: 'Status', render: (a: any) => <StatusBadge status={a.status} /> }]} /></Card>
    <JsonModal open={!!target} onClose={() => setTarget(null)} title={`Verify guarantor — ${target?.fullName ?? ''}`} hint="Confirm you have checked the guarantor's identity and affordability evidence." initial={{ reason: '' }} onSubmit={(v) => act.run(`/admin/guarantors/${target.id}/verify`, v)} />
  </div>);
}
