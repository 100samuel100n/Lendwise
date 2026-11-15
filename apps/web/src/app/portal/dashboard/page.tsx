'use client';
import Link from 'next/link';
import { useApi, formatMoney, fmtDate } from '@lending/api-client';
import { Alert, Badge, Button, Card, Empty, PageHeader, Spinner, Stat, StatusBadge } from '@lending/ui';
import { useMe } from '@/lib/portal/auth';

export default function Dashboard() {
  const { me } = useMe();
  const apps = useApi<any[]>('/me/applications'); const loans = useApi<any[]>('/me/loans'); const prof = useApi<any>('/me/profile'); const notes = useApi<any[]>('/me/notifications');
  const active = loans.data?.filter((l) => !['CLOSED', 'PENDING_ACTIVATION'].includes(l.status)) ?? [];
  const due = active.filter((l) => l.nextDueDate).sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0];
  const inProgress = apps.data?.filter((a) => !['DISBURSED', 'DECLINED', 'WITHDRAWN', 'EXPIRED'].includes(a.status)) ?? [];
  return (
    <>
      <PageHeader title="Welcome back" subtitle="Everything about your applications and loans, in one secure place." actions={<Link href="/portal/apply"><Button>New application</Button></Link>} />
      {!me?.phoneVerified && <div className="mb-4"><Alert tone="warn" title="Add a verified phone number">It helps us protect your account and lets you confirm sensitive actions by text. <Link className="underline" href="/portal/security">Set up now</Link></Alert></div>}
      {prof.data && prof.data.identityStatus !== 'VERIFIED' && <div className="mb-4"><Alert tone="info" title="Identity verification">Status: <StatusBadge status={prof.data.identityStatus} />. You will verify your identity as part of an application.</Alert></div>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Active loans" value={active.length} />
        <Stat label="Next payment" value={due ? formatMoney(due.nextDueAmountMinor, due.currency) : '—'} hint={due ? `due ${fmtDate(due.nextDueDate)}` : 'nothing due'} tone={due && due.dpd > 0 ? 'bad' : undefined} />
        <Stat label="Applications in progress" value={inProgress.length} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Applications" actions={<Link className="text-sm text-brand-700" href="/portal/applications">View all</Link>} padded={false}>
          {!apps.data ? <Spinner /> : !apps.data.length ? <Empty title="No applications yet" hint="Start one in a few minutes." /> : <ul className="divide-y divide-ink-100">{apps.data.slice(0, 5).map((a) => <li key={a.id}><Link href={`/portal/applications/${a.id}`} className="flex items-center justify-between px-5 py-3 hover:bg-ink-50"><div><p className="text-sm font-medium">{a.product}</p><p className="text-xs text-ink-500">{a.reference} · {formatMoney(a.amountMinor, a.currency)}</p></div><StatusBadge status={a.status} /></Link></li>)}</ul>}
        </Card>
        <Card title="Loans" actions={<Link className="text-sm text-brand-700" href="/portal/loans">View all</Link>} padded={false}>
          {!loans.data ? <Spinner /> : !active.length ? <Empty title="No active loans" /> : <ul className="divide-y divide-ink-100">{active.map((l) => <li key={l.id}><Link href={`/portal/loans/${l.id}`} className="flex items-center justify-between px-5 py-3 hover:bg-ink-50"><div><p className="text-sm font-medium">{l.product} <span className="text-ink-500">{l.loanNumber}</span></p><p className="text-xs text-ink-500">Outstanding {formatMoney(l.outstandingPrincipalMinor, l.currency)}</p></div><div className="text-right"><StatusBadge status={l.status} />{l.dpd > 0 && <p className="text-xs text-bad-600">{l.dpd} days overdue</p>}</div></Link></li>)}</ul>}
        </Card>
        <Card title="Recent notifications" className="lg:col-span-2">{!notes.data?.length ? <p className="text-sm text-ink-500">Nothing new.</p> : <ul className="space-y-2 text-sm">{notes.data.slice(0, 5).map((n) => <li key={n.id} className="flex items-start gap-2">{!n.readAt && <Badge tone="info">New</Badge>}<span><strong>{n.title}</strong> — {n.body}</span></li>)}</ul>}</Card>
      </div>
    </>
  );
}
