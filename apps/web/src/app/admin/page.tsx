'use client';
import Link from 'next/link';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApi } from '@lending/api-client';
import { Alert, Card, ErrorAlert, PageHeader, Spinner, Stat } from '@lending/ui';
import { useCan } from '@/lib/admin/auth';

const COLORS = ['#0e8a84', '#0b1f3a', '#5fbfba', '#b45309', '#7f93ab', '#b91c1c', '#43556c'];
export default function Dashboard() {
  const can = useCan('report:read');
  const { data, error, loading } = useApi<any>(can ? '/admin/reports/overview?currency=USD' : null);
  if (!can) return <><PageHeader title="Welcome" /><Alert tone="info">Use the menu to open your workspaces.</Alert></>;
  if (loading) return <Spinner />;
  const o = data?.operations; const p = data?.portfolio;
  const funnel = (data?.funnel ?? []).map((f: any) => ({ name: f.status.replace(/_/g, ' ').toLowerCase(), count: f.count }));
  const byCountry = Object.entries(p?.exposureByCountry ?? {}).map(([name, value]) => ({ name, value }));
  return (<><PageHeader title="Dashboard" subtitle={`Portfolio figures converted to ${data?.reportingCurrency} using the latest stored FX rates.`} /><ErrorAlert error={error} />
    {p?.unconvertedCurrencies?.length > 0 && <div className="mb-4"><Alert tone="warn" title="FX rates missing">Not included: {p.unconvertedCurrencies.join(', ')}. Add rates in Governance → Exchange rates.</Alert></div>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Stat label="Total exposure" value={Math.round(p?.totalExposure ?? 0).toLocaleString()} hint={data?.reportingCurrency} /><Stat label="NPL ratio" value={`${p?.nplRatioPct ?? 0}%`} tone={(p?.nplRatioPct ?? 0) > 5 ? 'bad' : 'ok'} hint="Default / legal / charged-off" /><Stat label="Country concentration (HHI)" value={p?.countryHHI ?? 0} hint=">2500 = highly concentrated" /><Stat label="Pending approvals" value={o?.pendingApprovals ?? 0} tone={(o?.pendingApprovals ?? 0) > 0 ? 'warn' : undefined} /></div>
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Link href="/admin/verification"><Stat label="Manual verifications" value={o?.manualVerifications ?? 0} /></Link><Link href="/admin/aml"><Stat label="Screening alerts" value={o?.openScreeningAlerts ?? 0} tone={(o?.openScreeningAlerts ?? 0) > 0 ? 'warn' : undefined} /></Link><Link href="/admin/fraud"><Stat label="Fraud alerts" value={o?.openFraudAlerts ?? 0} tone={(o?.openFraudAlerts ?? 0) > 0 ? 'warn' : undefined} /></Link><Link href="/admin/privacy"><Stat label="DSRs overdue" value={o?.dsrOverdue ?? 0} tone={(o?.dsrOverdue ?? 0) > 0 ? 'bad' : 'ok'} /></Link>
      <Stat label="Complaints overdue" value={o?.complaintsOverdue ?? 0} tone={(o?.complaintsOverdue ?? 0) > 0 ? 'bad' : 'ok'} /><Stat label="Open compliance cases" value={o?.openComplianceCases ?? 0} /><Stat label="Stale watch-lists" value={o?.staleWatchlists ?? 0} tone={(o?.staleWatchlists ?? 0) > 0 ? 'bad' : 'ok'} hint="Not refreshed in 48h" /></div>
    <div className="mt-6 grid gap-6 lg:grid-cols-2"><Card title="Application funnel"><div className="h-72"><ResponsiveContainer><BarChart data={funnel} layout="vertical" margin={{ left: 60 }}><CartesianGrid strokeDasharray="3 3" /><XAxis type="number" allowDecimals={false} /><YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="count" fill="#0e8a84" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div></Card>
      <Card title="Exposure by country"><div className="h-72">{byCountry.length ? <ResponsiveContainer><PieChart><Pie data={byCountry} dataKey="value" nameKey="name" outerRadius={100} label>{byCountry.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer> : <p className="p-6 text-sm text-ink-500">No active loans yet.</p>}</div></Card></div></>);
}
