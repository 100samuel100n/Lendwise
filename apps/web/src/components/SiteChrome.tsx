'use client';
import Link from 'next/link';
import * as React from 'react';
import { usePathname } from 'next/navigation';
import { ChevronRight, X, Globe2, ShieldCheck } from 'lucide-react';
import { Button, Select } from '@lending/ui';
import { api } from '@lending/api-client';
import { useCountry } from '@/lib/country';
import { useSession } from '@/lib/session';

const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? 'Meridian Credit';
const NAV = [['/loans', 'Loans'], ['/calculator', 'Calculator'], ['/rates-and-fees', 'Rates & fees'], ['/how-it-works', 'How it works'], ['/countries', 'Countries'], ['/security', 'Security & privacy'], ['/faq', 'FAQ']] as const;

export function CountrySelector({ compact }: { compact?: boolean }) {
  const { country, setCountry, countries, availabilityKnown, availabilityError } = useCountry();
  const groups = [...new Set(countries.map((c) => c.group))];
  return (
    <div className="flex w-full items-center gap-2 lg:w-auto">
      <Globe2 className="h-4 w-4 text-ink-500" aria-hidden />
      <label className="sr-only" htmlFor="country-select">Country</label>
      <select id="country-select" value={country ?? ''} onChange={(e) => setCountry(e.target.value)} className="w-full min-w-0 rounded-lg border-0 bg-white py-1.5 pl-2 pr-8 text-sm text-ink-900 ring-1 ring-inset ring-ink-300 focus:ring-2 focus:ring-brand-600">
        <option value="">Select country</option>
        {groups.map((g) => <optgroup key={g} label={g}>{countries.filter((c) => c.group === g).map((c) => <option key={c.code} value={c.code}>{c.name}{availabilityKnown && !c.available ? ' (not yet available)' : ''}</option>)}</optgroup>)}
      </select>
      {availabilityError && !compact && <span className="text-xs text-warn-700" role="status">Live availability could not be loaded.</span>}
    </div>
  );
}

/** Sign in / Apply — or, when a session already exists, a single button to that person's own area (decided by their role). */
function AccountActions({ mobile }: { mobile?: boolean }) {
  const session = useSession();
  if (session?.authenticated && session.redirectTo) {
    return <a href={session.redirectTo}><Button size={mobile ? undefined : 'sm'} className={mobile ? 'w-full' : undefined}>{session.audience === 'STAFF' ? 'Open console' : 'My dashboard'}</Button></a>;
  }
  return mobile
    ? <Link href="/register" className="block"><Button className="w-full">Apply</Button></Link>
    : <><Link href="/login" className="text-sm font-medium text-ink-700 hover:text-ink-900">Sign in</Link><Link href="/register"><Button size="sm">Apply</Button></Link></>;
}

export function Header() {
  const [open, setOpen] = React.useState(false); const [scrolled, setScrolled] = React.useState(false);
  const pathname = usePathname(); const toggleRef = React.useRef<HTMLButtonElement>(null); const panelRef = React.useRef<HTMLDivElement>(null);
  const close = React.useCallback(() => setOpen(false), []);
  React.useEffect(() => { close(); }, [pathname, close]); // always close after navigating
  React.useEffect(() => { const f = () => setScrolled(window.scrollY > 4); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key === 'Tab' && panelRef.current) { const f = panelRef.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),select,input'); if (!f.length) return; const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } } };
    const mq = window.matchMedia('(min-width: 1024px)'); const wide = () => mq.matches && close(); mq.addEventListener('change', wide);
    window.addEventListener('keydown', key); const t = setTimeout(() => panelRef.current?.querySelector<HTMLElement>('a[href]')?.focus(), 60);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', key); mq.removeEventListener('change', wide); clearTimeout(t); toggleRef.current?.focus({ preventScroll: true }); };
  }, [open, close]);
  const active = (h: string) => pathname === h || pathname?.startsWith(h + '/');
  return (
    <header className={`sticky top-0 z-40 border-b bg-white/90 backdrop-blur transition-shadow ${scrolled ? 'border-ink-200 shadow-card' : 'border-ink-100'}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold text-ink-900"><span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-600 to-brand-900 text-white shadow-sm"><ShieldCheck className="h-4 w-4" /></span>{BRAND}</Link>
        <nav className="hidden items-center gap-5 text-sm lg:flex" aria-label="Main">{NAV.map(([h, l]) => <Link key={h} href={h} className={`transition hover:text-ink-900 ${active(h) ? 'font-semibold text-ink-900' : 'text-ink-600'}`}>{l}</Link>)}</nav>
        <div className="hidden items-center gap-3 lg:flex"><CountrySelector compact /><AccountActions /></div>
        <button ref={toggleRef} type="button" className="relative grid h-11 w-11 place-items-center rounded-xl text-ink-900 ring-1 ring-inset ring-ink-200 transition active:scale-95 hover:bg-ink-50 lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>
          <span aria-hidden className="relative block h-4 w-5">
            <span className={`absolute left-0 block h-0.5 w-5 rounded bg-current transition-all duration-300 ${open ? 'top-[7px] rotate-45' : 'top-0'}`} />
            <span className={`absolute left-0 top-[7px] block h-0.5 w-5 rounded bg-current transition-all duration-200 ${open ? 'scale-x-0 opacity-0' : ''}`} />
            <span className={`absolute left-0 block h-0.5 w-5 rounded bg-current transition-all duration-300 ${open ? 'top-[7px] -rotate-45' : 'top-[14px]'}`} />
          </span>
        </button>
      </div>

      {/* mobile menu: slide-in sheet with backdrop. Always mounted so it can animate; hidden from keyboard and screen readers while closed. */}
      <div id="mobile-menu" className={`fixed inset-0 z-50 lg:hidden ${open ? '' : 'pointer-events-none invisible delay-300'} transition-[visibility]`} role="dialog" aria-modal="true" aria-label="Menu" aria-hidden={!open}>
        <button type="button" tabIndex={-1} aria-label="Close menu" onClick={close} className={`absolute inset-0 bg-ink-900/50 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} />
        <div ref={panelRef} className={`absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${open ? 'translate-x-0' : 'translate-x-full'}`}>
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3">
            <span className="flex items-center gap-2 font-semibold text-ink-900"><span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-600 to-brand-900 text-white"><ShieldCheck className="h-4 w-4" /></span>{BRAND}</span>
            <button type="button" onClick={close} aria-label="Close menu" className="grid h-10 w-10 place-items-center rounded-xl text-ink-700 ring-1 ring-inset ring-ink-200 transition hover:bg-ink-50 active:scale-95"><X className="h-5 w-5" /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4">
            <nav aria-label="Mobile" className="space-y-1">{NAV.map(([h, l]) => (
              <Link key={h} href={h} className={`flex items-center justify-between rounded-xl px-4 py-3 text-[15px] font-medium transition active:scale-[0.99] ${active(h) ? 'bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-200' : 'text-ink-800 hover:bg-ink-50'}`}>{l}<ChevronRight className={`h-4 w-4 ${active(h) ? 'text-brand-600' : 'text-ink-300'}`} /></Link>))}
            </nav>
            <div className="mt-5 rounded-2xl bg-ink-50 p-4 ring-1 ring-inset ring-ink-100"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">Your country</p><CountrySelector /></div>
          </div>
          <div className="space-y-2 border-t border-ink-100 bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <SessionAwareMobileActions />
          </div>
        </div>
      </div>
    </header>
  );
}

/** Bottom of the mobile menu: Apply (primary) + Sign in, or a single shortcut to the person's own area when already signed in. */
function SessionAwareMobileActions() {
  const session = useSession();
  if (session?.authenticated && session.redirectTo) return <a href={session.redirectTo} className="block"><Button className="w-full">{session.audience === 'STAFF' ? 'Open console' : 'My dashboard'}</Button></a>;
  return <><Link href="/register" className="block"><Button className="w-full">Apply now</Button></Link><Link href="/login" className="block"><Button variant="secondary" className="w-full">Sign in</Button></Link></>;
}

export function Footer() {
  const { country } = useCountry();
  const [co, setCo] = React.useState<{ lenderName: string; lenderRegistration: string; authorizations: { authority: string; type: string; reference: string }[] } | null>(null);
  React.useEffect(() => { api(`/public/company?country=${country ?? 'GB'}`).then(setCo).catch(() => setCo(null)); }, [country]);
  return (
    <footer className="mt-16 border-t border-ink-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm text-ink-600 md:grid-cols-4">
        <div><p className="font-semibold text-ink-900">{BRAND}</p><p className="mt-2 text-xs leading-5">{co?.lenderName}<br />{co?.lenderRegistration}</p>{!!co?.authorizations.length && <ul className="mt-2 space-y-1 text-xs">{co.authorizations.map((a, i) => <li key={i}>{a.type} — {a.authority} ({a.reference})</li>)}</ul>}</div>
        <div><p className="font-semibold text-ink-900">Loans</p><ul className="mt-2 space-y-1.5"><li><Link href="/loans/PERSONAL">Personal</Link></li><li><Link href="/loans/BUSINESS">Business</Link></li><li><Link href="/loans/MORTGAGE">Mortgage & property</Link></li><li><Link href="/loans/ASSET_BACKED">Asset-backed</Link></li><li><Link href="/loans/EDUCATION">Education</Link></li><li><Link href="/loans/INSTITUTIONAL">High-value</Link></li></ul></div>
        <div><p className="font-semibold text-ink-900">Help</p><ul className="mt-2 space-y-1.5"><li><Link href="/contact">Contact</Link></li><li><Link href="/complaints">Complaints</Link></li><li><Link href="/faq">FAQ</Link></li><li><Link href="/regulatory">Regulatory information</Link></li></ul></div>
        <div><p className="font-semibold text-ink-900">Legal</p><ul className="mt-2 space-y-1.5"><li><Link href="/legal/privacy">Privacy notice</Link></li><li><Link href="/legal/terms">Website terms</Link></li><li><Link href="/legal/cookies">Cookies</Link></li></ul></div>
      </div>
      <div className="border-t border-ink-100 px-4 py-4 text-center text-xs text-ink-500">Borrowing has costs and obligations. Loans are subject to status, affordability checks and approval. Availability varies by country and region. Missing repayments may have serious consequences.</div>
    </footer>
  );
}