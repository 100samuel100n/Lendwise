'use client';
import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, AlertOctagon, BadgeCheck, BarChart3, Banknote, BookOpen, Building2, ClipboardList, FileSignature, Fingerprint, Gavel, Globe2, Inbox, KeyRound, Landmark, LayoutDashboard, LifeBuoy, LogOut, Menu, Scale, ScrollText, ShieldCheck, Users, X, Package, Siren, Handshake, Briefcase, Gem, CreditCard, Bell, TrendingUp } from 'lucide-react';
import { api, useApi } from '@lending/api-client';
import { Alert, cx } from '@lending/ui';
import { useMe } from '@/lib/admin/auth';
import { useRealtime } from '@/lib/admin/realtime';

const NAV: { group: string; items: [string, string, any, string][] }[] = [
  { group: 'Lending', items: [['/admin', 'Dashboard', LayoutDashboard, 'report:read'], ['/admin/applications', 'Applications', ClipboardList, 'application:read'], ['/admin/underwriting', 'Underwriting queue', Scale, 'underwriting:read'], ['/admin/verification', 'Verification', Fingerprint, 'verification:read'], ['/admin/customers', 'Customers', Users, 'customer:read'], ['/admin/loans', 'Loans', Landmark, 'loan:read'], ['/admin/businesses', 'Businesses (KYB)', Building2, 'business:read'], ['/admin/collateral', 'Collateral', Gem, 'collateral:read'], ['/admin/facilities', 'Credit facilities', CreditCard, 'facility:read'], ['/admin/messages', 'Messages', Inbox, 'support:read']] },
  { group: 'Risk & compliance', items: [['/admin/aml', 'AML & sanctions', Siren, 'aml:read'], ['/admin/fraud', 'Fraud', AlertOctagon, 'fraud:read'], ['/admin/models', 'Models', Activity, 'system:models'], ['/admin/privacy', 'Privacy & DSR', ShieldCheck, 'privacy:read'], ['/admin/complaints', 'Complaints', LifeBuoy, 'complaint:read']] },
  { group: 'Operations', items: [['/admin/disbursements', 'Disbursements', Banknote, 'disbursement:read'], ['/admin/collections', 'Collections', Handshake, 'collections:read'], ['/admin/treasury', 'Treasury', Building2, 'treasury:read'], ['/admin/ledger', 'Ledger', BookOpen, 'ledger:read']] },
  { group: 'Configuration', items: [['/admin/products', 'Products', Package, 'product:read'], ['/admin/countries', 'Countries & compliance', Globe2, 'country:read'], ['/admin/templates', 'Templates', FileSignature, 'template:read'], ['/admin/notification-templates', 'Message templates', Bell, 'template:read'], ['/admin/rates', 'Reference rates', TrendingUp, 'rates:manage'], ['/admin/governance', 'Governance', Briefcase, 'system:config']] },
  { group: 'Governance', items: [['/admin/reports', 'Reports', BarChart3, 'report:read'], ['/admin/audit', 'Audit log', ScrollText, 'audit:read'], ['/admin/approvals', 'Approvals', BadgeCheck, 'application:read'], ['/admin/iam', 'Access management', KeyRound, 'iam:read']] },
];
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname(); const { me, can, signOut } = useMe(); const [open, setOpen] = React.useState(false); const [alert, setAlert] = React.useState('');
  const pending = useApi<any[]>(can('application:read') ? '/admin/approvals/pending' : null);
  useRealtime({ security_alert: (p: any) => setAlert(`Security alert: ${p.kind}`), screening_alert: () => undefined, application_ready: () => undefined });
  return (
    <div className="min-h-screen lg:flex">
      <aside className={cx('fixed inset-y-0 z-40 w-64 transform overflow-y-auto bg-gradient-to-b from-ink-900 via-ink-900 to-ink-800 p-4 text-ink-100 shadow-2xl transition lg:static lg:translate-x-0 lg:shadow-none', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex items-center justify-between"><Link href="/admin" className="flex items-center gap-2 font-semibold text-white"><span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-400 to-brand-700 shadow-md"><Gavel className="h-4 w-4 text-white" /></span><span className="font-display text-lg tracking-tight">Operations</span></Link><button className="lg:hidden" onClick={() => setOpen(false)}><X /></button></div>
        {NAV.map((g) => { const items = g.items.filter(([, , , p]) => me?.permissions.includes(p)); return items.length ? (
          <div key={g.group} className="mt-5"><p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-400">{g.group}</p>
            <nav className="mt-1 space-y-0.5">{items.map(([href, label, Icon]) => { const active = href === '/admin' ? path === '/admin' : path.startsWith(href); return <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined} className={cx('relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition', active ? 'bg-white/10 text-white before:absolute before:-left-4 before:top-1.5 before:h-6 before:w-1 before:rounded-r-full before:bg-brand-400' : 'text-ink-300 hover:bg-white/5 hover:text-white')}><Icon className="h-4 w-4" aria-hidden />{label}{href === '/approvals' && (pending.data?.length ?? 0) > 0 && <span className="ml-auto rounded-full bg-warn-600 px-1.5 text-[10px] font-semibold text-white">{pending.data!.length}</span>}</Link>; })}</nav></div>) : null; })}
        <div className="mt-8 border-t border-white/10 pt-4 text-xs"><p className="truncate font-medium text-white">{me?.staff?.fullName}</p><p className="truncate text-ink-300">{me?.roles.map((r) => r.replace(/_/g, ' ').toLowerCase()).join(', ')}</p><p className="text-ink-400">Markets: {me?.staff?.countries.join(', ')}</p><button onClick={signOut} className="mt-3 flex items-center gap-2 hover:text-white"><LogOut className="h-3.5 w-3.5" />Sign out</button></div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-ink-100/80 bg-white/80 px-4 py-3 backdrop-blur-xl"><button className="lg:hidden" onClick={() => setOpen(true)}><Menu /></button><span className="text-xs text-ink-500">All actions on this system are logged. Sessions end after 15 minutes of inactivity.</span>{me?.breakGlass && <span className="rounded bg-bad-600 px-2 py-0.5 text-xs font-semibold text-white">BREAK-GLASS ACTIVE</span>}</header>
        {alert && <div className="p-4"><Alert tone="bad" onClose={() => setAlert('')}>{alert}</Alert></div>}
        <div className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}