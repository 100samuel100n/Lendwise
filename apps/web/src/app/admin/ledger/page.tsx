'use client';
import * as React from 'react';
import { useApi } from '@lending/api-client';
import { Alert, Card, DataTable, PageHeader, Tabs, Badge } from '@lending/ui';
export default function Ledger() {
  const [tab, setTab] = React.useState('tb'); const tb = useApi<any>('/admin/ledger/trial-balance'); const en = useApi<any[]>(tab === 'entries' ? '/admin/ledger/entries?limit=50' : null, [tab]);
  return (<><PageHeader title="General ledger" subtitle="Double-entry, append-only (database triggers). Corrections are reversing entries." />
    <Tabs value={tab} onChange={setTab} tabs={[{ key: 'tb', label: 'Trial balance' }, { key: 'entries', label: 'Journal entries' }]} />
    <div className="mt-4 space-y-4">{tab === 'tb' && tb.data && <>{Object.entries(tb.data.totals).map(([c, t]: any) => <Alert key={c} tone={t.balanced ? 'ok' : 'bad'} title={`${c}: debits ${t.debit} / credits ${t.credit} — ${t.balanced ? 'balanced' : 'OUT OF BALANCE'}`} />)}<Card padded={false}><DataTable dense rows={tb.data.rows} columns={[{ key: 'currency', header: 'Ccy' }, { key: 'code', header: 'Account' }, { key: 'name', header: 'Name' }, { key: 'type', header: 'Type' }, { key: 'debit', header: 'Debit (minor)', align: 'right' }, { key: 'credit', header: 'Credit (minor)', align: 'right' }, { key: 'balance', header: 'Balance', align: 'right' }]} /></Card></>}
      {tab === 'entries' && <Card padded={false}><DataTable dense rows={en.data} columns={[{ key: 'seq', header: '#' }, { key: 'kind', header: 'Kind', render: (e: any) => <Badge tone={e.kind === 'REVERSAL' ? 'warn' : 'neutral'}>{e.kind}</Badge> }, { key: 'memo', header: 'Memo' }, { key: 'valueDate', header: 'Value date', render: (e: any) => String(e.valueDate).slice(0, 10) }, { key: 'lines', header: 'Lines', render: (e: any) => e.lines.map((l: any) => `${l.account.logicalCode} ${l.debitMinor !== '0' ? 'Dr ' + l.debitMinor : 'Cr ' + l.creditMinor}`).join(' · ') }]} /></Card>}</div></>);
}
