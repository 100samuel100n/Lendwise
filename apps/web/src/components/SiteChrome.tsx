'use client';
import Link from 'next/link';
import * as React from 'react';
import { Menu, X, Globe2, ShieldCheck } from 'lucide-react';
import { Button, Select } from '@lending/ui';
import { api } from '@lending/api-client';
import { useCountry } from '@/lib/country';
import { useSession } from '@/lib/session';

const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? 'Meridian Credit';
const NAV = [['/loans', 'Loans'], ['/calculator', 'Calculator'], ['/rates-and-fees', 'Rates & fees'], ['/how-it-works', 'How it works'], ['/countries', 'Countries'], ['/security', 'Security & privacy'], ['/faq', 'FAQ']] as const;

export function CountrySelector({ compact }: { compact?: boolean }) {
  const { country, setCountry, region, setRegion, countries, current, availabilityKnown, availabilityError } = useCountry();
  const groups = [...new Set(countries.map((c) => c.group))];
  return (
    <div className="flex items-center gap-2">
      <Globe2 className="h-4 w-4 text-ink-500" aria-hidden />
      <label className="sr-only" htmlFor="country-select">Country</label>
      <select id="country-select" value={country ?? ''} onChange={(e) => setCountry(e.target.value)} className="rounded-lg border-0 bg-white py-1.5 pl-2 pr-8 text-sm text-ink-900 ring-1 ring-inset ring-ink-300 focus:ring-2 focus:ring-brand-600">
        <option value="">Select country</option>
        {groups.map((g) => <optgroup key={g} label={g}>{countries.filter((c) => c.group === g).map((c) => <option key={c.code} value={c.code}>{c.name}{availabilityKnown && !c.available ? ' (not yet available)' : ''}</option>)}</optgroup>)}
      </select>
      {availabilityError && !compact && <span className="text-xs text-warn-700" role="status">Live availability could not be loaded.</span>}
      {!compact && current && current.regions.length > 0 && current.regionsAvailable.length > 0 && (
        <select aria-label={current.regionLabel} value={region ?? ''} onChange={(e) => setRegion(e.target.value || null)} className="rounded-lg border-0 bg-white py-1.5 pl-2 pr-8 text-sm text-ink-900 ring-1 ring-inset ring-ink-300">
          <option value="">{current.regionLabel}</option>{current.regions.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
        </select>
      )}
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
  const [open, setOpen] = React.useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold text-ink-900"><span className="grid h-8 w-8 place-items-center rounded-lg bg-ink-900 text-white"><ShieldCheck className="h-4 w-4" /></span>{BRAND}</Link>
        <nav className="hidden items-center gap-5 text-sm lg:flex" aria-label="Main">{NAV.map(([h, l]) => <Link key={h} href={h} className="text-ink-600 hover:text-ink-900">{l}</Link>)}</nav>
        <div className="hidden items-center gap-3 lg:flex"><CountrySelector compact /><AccountActions /></div>
        <button className="lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      </div>
      {open && <div className="space-y-3 border-t border-ink-100 bg-white px-4 py-4 lg:hidden"><CountrySelector />{NAV.map(([h, l]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="block py-1 text-ink-700">{l}</Link>)}<AccountActions mobile /></div>}
    </header>
  );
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
