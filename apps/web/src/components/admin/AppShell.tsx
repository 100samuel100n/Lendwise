'use client';
import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, AlertOctagon, BadgeCheck, BarChart3, Banknote, BookOpen, Building2, ClipboardList, FileSignature, Fingerprint, Gavel, Globe2, Inbox, KeyRound, Landmark, LayoutDashboard, LifeBuoy, LogOut, Menu, Scale, ScrollText, ShieldCheck, Users, X, Package, Siren, Handshake, Briefcase, Gem, CreditCard, Bell, TrendingUp } from 'lucide-react';
import { api, useApi } from '@lending/api-client';
import { Alert, cx } from '@lending/ui';
import { useMe } from '@/lib/admin/auth';
import { useRealtime } from '@/lib/admin/realtime';
import { useDrawer } from '@/lib/useDrawer';
import { LogoMark } from '@/components/site/Logo';

const NAV: { group: string; items: [string, string, any, string][] }[] = [
  { group: 'Lending', items: [['/admin', 'Dashboard', LayoutDashboard, 'report:read'], ['/admin/applications', 'Applications', ClipboardList, 'application:read'], ['/admin/underwriting', 'Underwriting queue', Scale, 'underwriting:read'], ['/admin/verification', 'Verification', Fingerprint, 'verification:read'], ['/admin/customers', 'Customers', Users, 'customer:read'], ['/admin/loans', 'Loans', Landmark, 'loan:read'], ['/admin/businesses', 'Businesses (KYB)', Building2, 'business:read'], ['/admin/collateral', 'Collateral', Gem, 'collateral:read'], ['/admin/facilities', 'Credit facilities', CreditCard, 'facility:read'], ['/admin/messages', 'Messages', Inbox, 'support:read']] },
  { group: 'Risk & compliance', items: [['/admin/aml', 'AML & sanctions', Siren, 'aml:read'], ['/admin/fraud', 'Fraud', AlertOctagon, 'fraud:read'], ['/admin/models', 'Models', Activity, 'system:models'], ['/admin/privacy', 'Privacy & DSR', ShieldCheck, 'privacy:read'], ['/admin/complaints', 'Complaints', LifeBuoy, 'complaint:read']] },
  { group: 'Operations', items: [['/admin/disbursements', 'Disbursements', Banknote, 'disbursement:read'], ['/admin/collections', 'Collections', Handshake, 'collections:read'], ['/admin/treasury', 'Treasury', Building2, 'treasury:read'], ['/admin/ledger', 'Ledger', BookOpen, 'ledger:read']] },
  { group: 'Configuration', items: [['/admin/products', 'Products', Package, 'product:read'], ['/admin/countries', 'Countries & compliance', Globe2, 'country:read'], ['/admin/templates', 'Templates', FileSignature, 'template:read'], ['/admin/notification-templates', 'Message templates', Bell, 'template:read'], ['/admin/rates', 'Reference rates', TrendingUp, 'rates:manage'], ['/admin/governance', 'Governance', Briefcase, 'system:config']] },
  { group: 'Governance', items: [['/admin/reports', 'Reports', BarChart3, 'report:read'], ['/admin/audit', 'Audit log', ScrollText, 'audit:read'], ['/admin/approvals', 'Approvals', BadgeCheck, 'application:read'], ['/admin/iam', 'Access management', KeyRound, 'iam:read']] },
];
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname(); const { me, can, signOut } = useMe(); const [alert, setAlert] = React.useState('');
  const panelRef = React.useRef<HTMLElement>(null); const menuRef = React.useRef<HTMLButtonElement>(null);
  const { open, close, toggle, onPanelClick, swipe, inert } = useDrawer({ panelRef, toggleRef: menuRef });
  const pending = useApi<any[]>(can('application:read') ? '/admin/approvals/pending' : null);
  useRealtime({ security_alert: (p: any) => setAlert(`Security alert: ${p.kind}`), screening_alert: () => undefined, application_ready: () => undefined });
  return (
    <div className="min-h-screen lg:flex lg:items-start">
      {open && <div aria-hidden onClick={() => close()} className="fixed inset-0 z-30 touch-none bg-ink-950/55 backdrop-blur-[2px] animate-fade-in lg:hidden" />}
      <aside ref={panelRef} id="admin-menu" onClick={onPanelClick} {...swipe('left')} {...(inert ? ({ inert: '' } as object) : {})} className={cx('fixed inset-y-0 left-0 z-40 w-64 max-w-[85vw] transform overflow-y-auto overscroll-contain bg-ink-950 p-4 text-ink-100 shadow-2xl transition-transform duration-300 ease-sheet lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:shadow-none', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex items-center justify-between"><Link href="/admin" className="flex items-center gap-2.5 font-semibold text-white"><LogoMark className="h-8 w-8 text-lg" /><span className="font-display text-lg font-medium tracking-tight">Operations</span></Link><button type="button" data-autofocus className="grid h-10 w-10 place-items-center rounded-lg text-ink-200 hover:bg-white/10 lg:hidden" onClick={() => close(true)} aria-label="Close menu"><X className="h-5 w-5" /></button></div>
        {NAV.map((g) => { const items = g.items.filter(([, , , p]) => me?.permissions.includes(p)); return items.length ? (
          <div key={g.group} className="mt-5"><p className="px-3 text-xs font-medium text-ink-400">{g.group}</p>
            <nav className="mt-1 space-y-0.5">{items.map(([href, label, Icon]) => { const active = href === '/admin' ? path === '/admin' : path.startsWith(href); return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={cx('relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition', active ? 'bg-white/10 text-white before:absolute before:-left-4 before:top-1.5 before:h-6 before:w-1 before:rounded-r-full before:bg-accent-400' : 'text-ink-300 hover:bg-white/5 hover:text-white')}><Icon className="h-4 w-4" aria-hidden />{label}{href === '/approvals' && (pending.data?.length ?? 0) > 0 && <span className="ml-auto rounded-full bg-warn-600 px-1.5 text-[10px] font-semibold text-white">{pending.data!.length}</span>}</Link>; })}</nav></div>) : null; })}
        <div className="mt-8 border-t border-white/10 pt-4 text-xs"><p className="truncate font-medium text-white">{me?.staff?.fullName}</p><p className="truncate text-ink-300">{me?.roles.map((r) => r.replace(/_/g, ' ').toLowerCase()).join(', ')}</p><p className="text-ink-400">Markets: {me?.staff?.countries.join(', ')}</p><button onClick={signOut} className="mt-3 flex items-center gap-2 hover:text-white"><LogOut className="h-3.5 w-3.5" />Sign out</button></div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-ink-200/70 bg-white/90 px-4 py-2.5 backdrop-blur-md"><button ref={menuRef} type="button" className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-xl hover:bg-ink-100 lg:hidden" onClick={toggle} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="admin-menu"><Menu /></button><span className="text-xs text-ink-500">All actions on this system are logged. Sessions end after 15 minutes of inactivity.</span>{me?.breakGlass && <span className="rounded bg-bad-600 px-2 py-0.5 text-xs font-semibold text-white">BREAK-GLASS ACTIVE</span>}</header>
        {alert && <div className="p-4"><Alert tone="bad" onClose={() => setAlert('')}>{alert}</Alert></div>}
        <div className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}