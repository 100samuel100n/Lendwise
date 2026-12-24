'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@lending/api-client';
import { fmtDate, fmtDateTime } from '@lending/api-client';
import { Button, Card, Input, PageHeader, Spinner, StatusBadge } from '@lending/ui';
import { MapPin, Search, ShieldCheck, Users } from 'lucide-react';

const PAGE = 25;
const initials = (n: string, e: string) => (n || e).split(/[\s@•]+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('') || '?';

/** Customers are listed on arrival (newest first). Typing narrows the list by email, name, application reference or loan number. */
export default function Customers() {
  const router = useRouter();
  const [q, setQ] = React.useState(''); const [rows, setRows] = React.useState<any[] | null>(null); const [more, setMore] = React.useState(false); const [busy, setBusy] = React.useState(false); const [err, setErr] = React.useState('');
  const load = React.useCallback(async (term: string, skip: number) => {
    setBusy(true); setErr('');
    try { const r = await api<any[]>(`/admin/customers?q=${encodeURIComponent(term.trim())}&skip=${skip}`); setRows((cur) => (skip ? [...(cur ?? []), ...r] : r)); setMore(r.length === PAGE); }
    catch (e: any) { setErr(e?.message ?? 'Could not load customers'); if (!skip) setRows([]); } finally { setBusy(false); }
  }, []);
  React.useEffect(() => { const t = setTimeout(() => load(q, 0), q ? 250 : 0); return () => clearTimeout(t); }, [q, load]);
  return (<>
    <PageHeader title="Customers" subtitle="Everyone who has registered, newest first. Search by email, name, application reference or loan number. Shows where each customer last signed in from. Every record view is audited." />
    <div className="relative mb-5 max-w-lg"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden /><Input autoFocus className="pl-10" placeholder="Search customers…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search customers" /></div>
    {err && <p className="mb-3 text-sm text-bad-600" role="alert">{err}</p>}
    <Card padded={false}>
      {!rows ? <Spinner /> : !rows.length ? <div className="p-10 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-ink-100 text-ink-500"><Users className="h-6 w-6" /></span><p className="mt-3 font-medium text-ink-800">{q ? 'No customers match that search' : 'No customers yet'}</p><p className="mt-1 text-sm text-ink-500">{q ? 'Try a different email, name or reference.' : 'Customers appear here as soon as they register.'}</p></div> : (
        <ul className="divide-y divide-ink-100">
          {rows.map((r) => (
            <li key={r.id}><button type="button" onClick={() => router.push(`/admin/customers/${r.id}`)} className="group flex w-full items-center gap-4 px-5 py-3.5 text-left transition hover:bg-brand-50/50 focus:bg-brand-50/50 focus:outline-none">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-800 text-sm font-semibold text-white shadow-sm">{initials(r.name, r.email)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-medium text-ink-900">{r.name || 'Not yet named'}{r.vulnerable && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wider text-brand-700 ring-1 ring-inset ring-brand-200">Vulnerable</span>}</span><span className="block truncate text-xs text-ink-500">{r.email}{r.country ? ` · ${r.country}` : ''} · joined {fmtDate(r.createdAt)}</span><span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[11px] text-ink-500"><span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{r.lastLocation ?? 'Location unknown'}</span>{r.lastIp && <span className="font-mono">{r.lastIp}</span>}<span>{r.lastLoginAt ? `last seen ${fmtDateTime(r.lastLoginAt)}` : 'never signed in'}</span></span></span>
              <span className="hidden text-right text-xs text-ink-500 sm:block"><span className="block tabular-nums">{r.applications} application{r.applications === 1 ? '' : 's'} · {r.loans} loan{r.loans === 1 ? '' : 's'}</span><span className="block tabular-nums">{r.documents} file{r.documents === 1 ? '' : 's'}</span><span className="inline-flex items-center gap-1"><ShieldCheck className={`h-3 w-3 ${r.mfa ? 'text-ok-600' : 'text-ink-300'}`} />{r.mfa ? 'MFA on' : 'No MFA'}{r.accountStatus && r.accountStatus !== 'ACTIVE' ? <span className="ml-1 font-semibold text-bad-600">· {String(r.accountStatus).toLowerCase()}</span> : null}</span></span>
              <span className="shrink-0"><StatusBadge status={r.identityStatus} /></span>
            </button></li>))}
        </ul>)}
      {rows && more && <div className="border-t border-ink-100 p-3 text-center"><Button variant="secondary" size="sm" loading={busy} onClick={() => load(q, rows.length)}>Load more</Button></div>}
    </Card></>);
}