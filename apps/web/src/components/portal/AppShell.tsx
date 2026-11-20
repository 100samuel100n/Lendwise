'use client';
import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, FileText, Home, Landmark, Mail, Menu, PlusCircle, Settings, ShieldCheck, LifeBuoy, LockKeyhole, FolderLock, X, LogOut, Wallet, CreditCard, Gem, Users } from 'lucide-react';
import { useApi } from '@lending/api-client';
import { cx } from '@lending/ui';
import { useMe } from '@/lib/portal/auth';
import { useRealtime } from '@/lib/portal/realtime';

const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? 'Meridian Credit';
const NAV = [
  ['/portal/dashboard', 'Overview', Home], ['/portal/apply', 'New application', PlusCircle], ['/portal/applications', 'Applications', FileText], ['/portal/loans', 'My loans', Landmark], ['/portal/bank-accounts', 'Bank accounts', Wallet], ['/portal/facilities', 'Credit lines', CreditCard], ['/portal/collateral', 'Assets pledged', Gem], ['/portal/guarantee', 'Guarantees', Users],
  ['/portal/documents', 'Documents', FolderLock], ['/portal/messages', 'Secure messages', Mail], ['/portal/profile', 'Profile', Settings], ['/portal/security', 'Security', LockKeyhole], ['/portal/privacy', 'Privacy', ShieldCheck], ['/portal/support', 'Help & complaints', LifeBuoy],
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname(); const { me, signOut } = useMe();
  const [open, setOpen] = React.useState(false);
  const notes = useApi<any[]>('/me/notifications');
  useRealtime({ notification: () => notes.reload(), application_status: () => notes.reload(), payment_applied: () => notes.reload(), message_received: () => notes.reload(), poll: () => notes.reload() }, '/me/notifications');
  const unread = notes.data?.filter((n) => !n.readAt).length ?? 0;
  return (
    <div className="min-h-screen lg:flex">
      <aside className={cx('fixed inset-y-0 z-40 w-64 transform bg-gradient-to-b from-ink-900 via-ink-900 to-ink-800 p-4 text-ink-100 shadow-2xl transition lg:static lg:translate-x-0 lg:shadow-none', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex items-center justify-between"><Link href="/portal/dashboard" className="flex items-center gap-2 font-semibold text-white"><span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-400 to-brand-700 shadow-md"><ShieldCheck className="h-4 w-4 text-white" /></span><span className="font-display text-lg tracking-tight">{BRAND}</span></Link><button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button></div>
        <nav className="mt-6 space-y-1" aria-label="Main">
          {NAV.map(([href, label, Icon]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={path.startsWith(href) ? 'page' : undefined} className={cx('relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition', path.startsWith(href) ? 'bg-white/10 text-white before:absolute before:-left-4 before:top-2 before:h-6 before:w-1 before:rounded-r-full before:bg-brand-400' : 'text-ink-300 hover:bg-white/5 hover:text-white')}><Icon className="h-4 w-4" aria-hidden />{label}</Link>
          ))}
        </nav>
        <div className="absolute inset-x-4 bottom-4 text-xs text-ink-300"><p className="truncate">{me?.email}</p><button onClick={signOut} className="mt-2 flex items-center gap-2 text-ink-100 hover:text-white"><LogOut className="h-3.5 w-3.5" />Sign out</button></div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-ink-100/80 bg-white/80 px-4 py-3 backdrop-blur-xl">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
          <div className="flex items-center gap-2 text-sm text-ink-500"><span className="h-2 w-2 rounded-full bg-ok-600" aria-hidden />Secure session</div>
          <Link href="/portal/notifications" className="relative rounded-full p-2 hover:bg-ink-100" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}><Bell className="h-5 w-5" />{unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-bad-600 px-1 text-[10px] font-semibold text-white">{unread}</span>}</Link>
        </header>
        <div className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
