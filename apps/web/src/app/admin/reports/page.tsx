'use client';
import * as React from 'react';
import { api, formatMoney, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, JsonView, PageHeader, Stat, Tabs } from '@lending/ui';
import { JsonModal, useAction } from '@/components/admin/Tools';
export default function Reports() {
  const [tab, setTab] = React.useState('portfolio'); const pf = useApi<any>('/admin/reports/portfolio'); const defs = useApi<any[]>('/admin/reports/regulatory/definitions'); const runs = useApi<any[]>('/admin/reports/regulatory/runs'); const st = useApi<any[]>('/admin/reports/stress-tests');
  const [m, setM] = React.useState<string | null>(null); const [csv, setCsv] = React.useState('');
  return (<><PageHeader title="Reports & stress testing" />
    <Tabs value={tab} onChange={setTab} tabs={[{ key: 'portfolio', label: 'Portfolio' }, { key: 'stress', label: 'Stress tests' }, { key: 'reg', label: 'Regulatory reports' }]} />
    <div className="mt-4 space-y-4">
      {tab === 'portfolio' && pf.data && <><div className="grid gap-3 sm:grid-cols-4">{Object.entries(pf.data.dpdBuckets).map(([b, v]: any) => <Stat key={b} label={`DPD ${b}`} value={v.count} hint={`${v.exposureMinor} minor units`} tone={b === '90+' && v.count ? 'bad' : undefined} />)}</div><Card title="Exposure by category"><JsonView value={pf.data.byCategory} maxHeight={160} /></Card></>}
      {tab === 'stress' && <><Button onClick={() => setM('stress')}>Run stress test</Button><Alert tone="info">Re-runs origination affordability with shocks. Expected loss is only computed when you supply PD/LGD from the approved risk model — nothing is invented.</Alert><Card padded={false}><DataTable rows={st.data} columns={[{ key: 'name', header: 'Scenario' }, { key: 'createdAt', header: 'Run', render: (r: any) => new Date(r.createdAt).toLocaleString() }, { key: 'res', header: 'Result', render: (r: any) => `${r.results.atRiskLoans}/${r.results.loansAssessed} loans at risk (${r.results.atRiskPct}% of exposure)` }]} /></Card></>}
      {tab === 'reg' && <><Card title="Available reports" padded={false}><DataTable rows={defs.data} columns={[{ key: 'title', header: 'Report' }, { key: 'description', header: 'Contents' }, { key: 'g', header: '', render: (d: any) => <Button size="sm" onClick={() => setM(d.key)}>Generate</Button> }]} /></Card><Alert tone="warn">These are internal data extracts. Regulator-specific templates and submission formats per country are configured with compliance before official filing.</Alert>{csv && <Card title="Last generated CSV"><pre className="max-h-64 overflow-auto text-xs">{csv}</pre></Card>}<Card title="Previous runs" padded={false}><DataTable rows={runs.data} columns={[{ key: 'definitionKey', header: 'Report' }, { key: 'country', header: 'Country' }, { key: 'rowCount', header: 'Rows' }, { key: 'createdAt', header: 'Generated', render: (r: any) => new Date(r.createdAt).toLocaleString() }]} /></Card></>}
    </div>
    <JsonModal open={m === 'stress'} onClose={() => setM(null)} title="Stress scenario" initial={{ name: 'Rates +3pp, income −10%', rateShockPctPoints: 3, incomeShockPct: -10, expenseShockPct: 5, pdMultiplier: 1.5 }} onSubmit={async (v) => { await api('/admin/reports/stress-tests', { body: v }); st.reload(); }} />
    <JsonModal open={!!m && !['stress'].includes(m)} onClose={() => setM(null)} title={`Generate ${m}`} initial={{ key: m, country: '', periodStart: new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10), periodEnd: new Date().toISOString().slice(0, 10) }} onSubmit={async (v) => { const r = await api('/admin/reports/regulatory/generate', { body: { ...v, country: v.country || undefined } }); setCsv(r.csv); runs.reload(); }} /></>);
}
void formatMoney;
