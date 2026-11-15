'use client';
import * as React from 'react';
import { formatMoney, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, PageHeader, StatusBadge } from '@lending/ui';
import { useAction } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';
export default function Disbursements() {
  const q = useApi<any[]>('/admin/disbursements'); const act = useAction(() => q.reload()); const [probs, setProbs] = React.useState<string[]>([]);
  const canAuth = useCan('disbursement:authorize'); const canExec = useCan('disbursement:execute');
  const check = async (id: string) => { const r = await act.run(`/admin/disbursements/${id}/checks`); setProbs(r?.problems ?? []); };
  return (<><PageHeader title="Disbursements" subtitle="Seven-step gate: approved → agreement accepted → conditions → beneficiary verified → authorised → instruction recorded → reconciled. Authoriser ≠ approver ≠ executor." />
    {act.banner}{probs.length > 0 && <Alert tone="warn" title="Checks failed">{probs.map((p) => <p key={p}>• {p}</p>)}</Alert>}
    <Card padded={false} className="mt-3"><DataTable rows={q.data} empty="Nothing in the queue" columns={[{ key: 'reference', header: 'Ref' }, { key: 'b', header: 'Beneficiary', render: (d: any) => `${d.beneficiary.holderName} •••• ${d.beneficiary.accountLast4} (${d.beneficiary.status.toLowerCase()})` }, { key: 'amt', header: 'Net payout', align: 'right', render: (d: any) => formatMoney(d.netAmountMinor, d.currency) }, { key: 'status', header: 'Status', render: (d: any) => <StatusBadge status={d.status} /> }, { key: 'act', header: '', render: (d: any) => <div className="flex gap-1">
      {d.status === 'PENDING_CHECKS' && <Button size="sm" variant="secondary" onClick={() => check(d.id)}>Run checks</Button>}
      {d.status === 'PENDING_AUTHORIZATION' && canAuth && <Button size="sm" onClick={() => act.run(`/admin/disbursements/${d.id}/authorize`)}>Authorise</Button>}
      {d.status === 'AUTHORIZED' && canExec && <Button size="sm" onClick={() => act.run(`/admin/disbursements/${d.id}/execute`)}>Execute</Button>}
      {d.status === 'SUBMITTED' && canExec && <Button size="sm" variant="secondary" onClick={() => act.run(`/admin/disbursements/${d.id}/settle`, {})}>Confirm settled</Button>}</div> }]} /></Card></>);
}
