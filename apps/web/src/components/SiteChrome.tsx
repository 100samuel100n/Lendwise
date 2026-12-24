'use client';
import Link from 'next/link';
import * as React from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, ChevronDown, Globe2, X } from 'lucide-react';
import { buttonStyles } from '@lending/ui';
import { api } from '@lending/api-client';
import { useCountry } from '@/lib/country';
import { useSession } from '@/lib/session';
import { useDrawer } from '@/lib/useDrawer';
import { BRAND, Logo } from '@/components/site/Logo';
import { Rosette } from '@/components/site/PageHero';

const NAV = [['/loans', 'Loans'], ['/calculator', 'Calculator'], ['/rates-and-fees', 'Rates & fees'], ['/how-it-works', 'How it works'], ['/countries', 'Countries'], ['/security', 'Security'], ['/faq', 'FAQ']] as const;
/** Below this width the navigation lives in the slide-in menu. Wide enough for every link + country + sign-in without crowding. */
const FULL_NAV_PX = 1280;

export function CountrySelector({ compact }: { compact?: boolean }) {
  const { country, setCountry, countries, availabilityKnown, availabilityError } = useCountry();
  const groups = [...new Set(countries.map((c) => c.group))];
  return (
    <div className={compact ? 'w-auto' : 'w-full'}>
      <div className="relative">
        <Globe2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden />
        <label className="sr-only" htmlFor={compact ? 'country-select' : 'country-select-menu'}>Country</label>
        <select id={compact ? 'country-select' : 'country-select-menu'} value={country ?? ''} onChange={(e) => setCountry(e.target.value)}
          className={`w-full min-w-0 cursor-pointer appearance-none truncate border-0 bg-white pl-10 pr-9 text-ink-900 ring-1 ring-inset ring-ink-300 transition hover:ring-ink-400 focus:ring-2 focus:ring-brand-600 ${compact ? 'max-w-[11rem] rounded-full py-2 text-[13.5px]' : 'rounded-xl py-3 text-base'}`}>
          <option value="">Select country</option>
          {groups.map((g) => <optgroup key={g} label={g}>{countries.filter((c) => c.group === g).map((c) => <option key={c.code} value={c.code}>{c.name}{availabilityKnown && !c.available ? ' (not yet available)' : ''}</option>)}</optgroup>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden />
      </div>
      {availabilityError && !compact && <p className="mt-2 text-xs text-warn-700" role="status">Live availability could not be loaded.</p>}
    </div>
  );
}

/** Sign in / Apply — or, when a session already exists, a single button to that person's own area (decided by their role). */
function AccountActions({ stacked }: { stacked?: boolean }) {
  const session = useSession();
  const size = stacked ? 'lg' : 'sm';
  if (session?.authenticated && session.redirectTo) {
    return <a href={session.redirectTo} className={buttonStyles({ size, className: stacked ? 'w-full' : undefined })}>{session.audience === 'STAFF' ? 'Open console' : 'My dashboard'}</a>;
  }
  return stacked
    ? <><Link href="/register" className={buttonStyles({ size, className: 'w-full' })}>Apply now</Link><Link href="/login" className={buttonStyles({ size, variant: 'secondary', className: 'w-full' })}>Sign in</Link></>
    : <><Link href="/login" className="rounded-md px-1 py-2 text-[13.5px] font-medium text-ink-700 transition hover:text-ink-900">Sign in</Link><Link href="/register" className={buttonStyles({ size })}>Apply</Link></>;
}

export function Header() {
  const pathname = usePathname();
  const toggleRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const headerRef = React.useRef<HTMLElement>(null);
  const { open, close, toggle, onPanelClick, swipe, inert } = useDrawer({ toggleRef, panelRef, breakpoint: FULL_NAV_PX });
  const [mounted, setMounted] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const [hidden, setHidden] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  // Smart header: on small screens it slides away while reading (scrolling down) and returns the moment you scroll up. Never hidden while
  // the menu is open, near the top of the page, or while keyboard focus is inside it.
  React.useEffect(() => {
    const wide = window.matchMedia(`(min-width: ${FULL_NAV_PX}px)`);
    let last = Math.max(0, window.scrollY); let queued = false;
    const run = () => {
      queued = false;
      const y = Math.max(0, window.scrollY);
      setScrolled(y > 4);
      if (open || wide.matches || y < 96) { setHidden(false); last = y; return; }
      const dy = y - last;
      if (Math.abs(dy) < 8) return;
      if (dy > 0 && !headerRef.current?.contains(document.activeElement)) setHidden(true); else if (dy < 0) setHidden(false);
      last = y;
    };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
    run();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [open]);
  React.useEffect(() => { setHidden(false); }, [pathname]);

  const active = (h: string) => pathname === h || !!pathname?.startsWith(h + '/');
  return (
    <>
      <header ref={headerRef} className={`sticky top-0 z-40 border-b transition-[transform,box-shadow,background-color] duration-300 ease-out ${hidden ? '-translate-y-full' : 'translate-y-0'} ${scrolled ? 'border-ink-200 bg-white/90 shadow-[0_8px_24px_-16px_rgba(18,29,46,.25)] backdrop-blur-md' : 'border-ink-200/70 bg-white'}`}>
        <div className="wrap flex h-16 items-center justify-between gap-6 xl:h-[4.25rem]">
          <Logo />
          <nav className="ml-4 hidden h-full flex-1 items-stretch xl:flex" aria-label="Main">
            {NAV.map(([h, l]) => (
              <Link key={h} href={h} aria-current={active(h) ? 'page' : undefined} className={`relative flex items-center px-3 text-[14px] font-medium transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand-700 after:transition-transform after:duration-300 after:ease-out ${active(h) ? 'text-ink-900 after:scale-x-100' : 'text-ink-600 after:scale-x-0 hover:text-ink-900 hover:after:scale-x-100 hover:after:bg-ink-300'}`}>{l}</Link>
            ))}
          </nav>
          <div className="hidden items-center gap-3 xl:flex"><CountrySelector compact /><span className="h-5 w-px bg-ink-200" aria-hidden /><AccountActions /></div>
          <button ref={toggleRef} type="button" onClick={toggle} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-menu"
            className="relative -mr-1 grid h-11 w-11 place-items-center rounded-xl text-ink-900 transition hover:bg-ink-100 active:scale-95 xl:hidden">
            <span aria-hidden className="relative block h-3.5 w-[22px]">
              <span className={`absolute left-0 block h-[1.5px] w-full rounded bg-current transition-all duration-300 ${open ? 'top-[6px] rotate-45' : 'top-0'}`} />
              <span className={`absolute left-0 top-[6px] block h-[1.5px] w-full rounded bg-current transition-all duration-200 ${open ? 'scale-x-0 opacity-0' : ''}`} />
              <span className={`absolute left-0 block h-[1.5px] w-full rounded bg-current transition-all duration-300 ${open ? 'top-[6px] -rotate-45' : 'top-[12px]'}`} />
            </span>
          </button>
        </div>
      </header>

      {/*
        The menu is rendered into <body>, NOT inside <header>. A header with backdrop-filter (the frosted glass above) becomes the containing block
        for every position:fixed descendant, which squeezed the "full-screen" menu into the 64px header and made it behave as if stuck.
        Always mounted so it can animate; invisible and inert (unreachable by keyboard / screen readers) while closed.
      */}
      {mounted && createPortal(
        <div className={`fixed inset-0 z-[60] xl:hidden ${open ? 'visible' : 'invisible pointer-events-none delay-300'} transition-[visibility]`}>
          <div aria-hidden onClick={() => close()} className={`absolute inset-0 touch-none bg-ink-950/55 backdrop-blur-[2px] transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} />
          <div id="mobile-menu" ref={panelRef} role="dialog" aria-modal="true" aria-label="Menu" onClick={onPanelClick} {...swipe('right')} {...(inert ? ({ inert: '' } as object) : {})}
            className={`absolute inset-y-0 right-0 flex w-[min(92vw,24rem)] flex-col bg-white shadow-sheet transition-transform duration-300 ease-sheet ${open ? 'translate-x-0' : 'translate-x-full'}`}>
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-ink-100 pl-5 pr-3">
              <Logo />
              <button type="button" data-autofocus onClick={() => close(true)} aria-label="Close menu" className="grid h-11 w-11 place-items-center rounded-xl text-ink-800 transition hover:bg-ink-100 active:scale-95"><X className="h-5 w-5" /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-2">
              <nav aria-label="Mobile">
                <ul className="divide-y divide-ink-100">
                  {NAV.map(([h, l]) => (
                    <li key={h}>
                      <Link href={h} aria-current={active(h) ? 'page' : undefined} className={`group flex min-h-[3.5rem] items-center justify-between py-3 font-display text-[1.5rem] leading-none tracking-tight transition-colors ${active(h) ? 'text-brand-700' : 'text-ink-900 active:text-brand-700'}`}>
                        <span className="flex items-center gap-3">{active(h) && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent-500" />}{l}</span>
                        <ArrowUpRight aria-hidden className="h-[18px] w-[18px] text-ink-300 transition group-active:text-brand-700" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="mt-6">
                <p className="mb-2 text-sm font-medium text-ink-600">Where do you live?</p>
                <CountrySelector />
              </div>
            </div>
            <div className="shrink-0 space-y-2.5 border-t border-ink-100 bg-ink-50 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4"><AccountActions stacked /></div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

const FOOT_LINK = 'inline-block py-1 text-[14.5px] text-ink-300 transition-colors hover:text-white';
export function Footer() {
  const { country } = useCountry();
  const [co, setCo] = React.useState<{ lenderName: string; lenderRegistration: string; authorizations: { authority: string; type: string; reference: string }[] } | null>(null);
  React.useEffect(() => { api(`/public/company?country=${country ?? 'GB'}`).then(setCo).catch(() => setCo(null)); }, [country]);
  const col = (title: string, links: [string, string][]) => (
    <nav aria-label={title}><h2 className="font-sans text-[15px] font-semibold tracking-normal text-white">{title}</h2><ul className="mt-3 space-y-0.5">{links.map(([h, l]) => <li key={h}><Link href={h} className={FOOT_LINK}>{l}</Link></li>)}</ul></nav>
  );
  return (
    <footer className="on-dark relative isolate overflow-hidden bg-brand-950 text-ink-300">
      <Rosette className="-bottom-72 -right-48 -z-10 h-[44rem] w-[44rem] bg-accent-300/[.09]" />
      <div className="wrap grid gap-12 pb-10 pt-14 sm:pt-16 lg:grid-cols-[1.4fr_2.6fr]">
        <div className="max-w-sm">
          <Logo onDark />
          <p className="mt-5 text-[14.5px] leading-6">Clear, regulated online lending with the full cost shown before you commit.</p>
          {(co?.lenderName || co?.lenderRegistration) && <p className="mt-5 text-[13px] leading-5 text-ink-400">{co?.lenderName}{co?.lenderRegistration && <><br />{co.lenderRegistration}</>}</p>}
          {!!co?.authorizations.length && <ul className="mt-2 space-y-1 text-[13px] leading-5 text-ink-400">{co.authorizations.map((a, i) => <li key={i}>{a.type}, {a.authority} ({a.reference})</li>)}</ul>}
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4">
          {col('Loans', [['/loans/PERSONAL', 'Personal'], ['/loans/BUSINESS', 'Business'], ['/loans/MORTGAGE', 'Mortgage & property'], ['/loans/ASSET_BACKED', 'Asset-backed'], ['/loans/EDUCATION', 'Education'], ['/loans/INSTITUTIONAL', 'High-value']])}
          {col('Explore', [['/how-it-works', 'How it works'], ['/calculator', 'Calculator'], ['/rates-and-fees', 'Rates & fees'], ['/countries', 'Where we lend'], ['/security', 'Security & privacy'], ['/about', 'About us']])}
          {col('Help', [['/contact', 'Contact'], ['/faq', 'FAQ'], ['/complaints', 'Complaints'], ['/regulatory', 'Regulatory information']])}
          {col('Legal', [['/legal/privacy', 'Privacy notice'], ['/legal/terms', 'Website terms'], ['/legal/cookies', 'Cookies']])}
        </div>
      </div>
      <div className="wrap pb-10">
        <p className="rounded-xl border border-white/10 bg-white/[.03] p-4 text-[13px] leading-6 text-ink-300 sm:p-5">Borrowing has costs and obligations. Loans are subject to status, affordability checks and approval. Availability varies by country and region. Missing repayments may have serious consequences.</p>
        <p className="mt-6 text-[13px] text-ink-400">© {new Date().getFullYear()} {BRAND}. All rights reserved.</p>
      </div>
    </footer>
  );
}
