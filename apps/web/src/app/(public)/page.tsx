import Link from 'next/link';
import { ShieldCheck, Scale, Lock, Globe2, FileCheck2, HeartHandshake } from 'lucide-react';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES } from '@lending/shared';
import type { Metadata } from 'next';
import { ProductCards } from '@/components/ProductList';

export const metadata: Metadata = {
  title: { absolute: 'Online loans: personal, business, mortgage, vehicle and education | Apply in minutes' },
  description: 'Compare and apply for regulated online loans with costs shown upfront. Personal, business, mortgage, vehicle and education finance, with secure identity checks and e-signing.',
  alternates: { canonical: '/' },
  openGraph: { url: '/' },
};

const BLURB: Record<string, string> = {
  PERSONAL: 'Short- and medium-term loans, debt consolidation, medical and home-improvement financing.',
  BUSINESS: 'Working capital, equipment, expansion and commercial property finance for businesses.',
  MORTGAGE: 'Residential, buy-to-let, refinancing, equity and construction finance.',
  ASSET_BACKED: 'Vehicle, machinery and equipment financing secured on the asset.',
  EDUCATION: 'Tuition, professional development and purpose-specific credit.',
  INSTITUTIONAL: 'Large facilities, private secured lending and structured financing.',
};

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-ink-900 via-ink-900 to-brand-900 text-white"><div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl" aria-hidden />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="text-sm font-medium uppercase tracking-widest text-brand-300">Responsible lending, worldwide</p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-6xl">Borrowing that is clear, fair and secure.</h1>
            <p className="mt-4 max-w-xl text-lg text-ink-200">Apply online in minutes. See the full cost before you commit. We verify identity carefully, protect your data with bank-grade encryption, and decide on affordability — not just income.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className="rounded-lg bg-brand-500 px-6 py-3 font-medium text-white hover:bg-brand-400">Start an application</Link>
              <Link href="/calculator" className="rounded-lg bg-white/10 px-6 py-3 font-medium ring-1 ring-inset ring-white/30 hover:bg-white/20">Try the calculator</Link>
            </div>
            <p className="mt-4 text-xs text-ink-300">Checking your options will not be a commitment. Representative examples are illustrations only; the rate you are offered depends on your circumstances.</p>
          </div>
          <ul className="grid grid-cols-2 gap-3 text-sm">
            {[[ShieldCheck, 'Regulated markets only', 'We only lend where we hold the permissions to do so.'], [Scale, 'Affordability first', 'We assess whether repayments are sustainable for you.'], [Lock, 'Encrypted & private', 'Sensitive identifiers are tokenised in a separate vault.'], [FileCheck2, 'Transparent costs', 'APR, total cost and schedule shown before you accept.']].map(([I, t, d]: any) => (
              <li key={t} className="rounded-xl bg-white/5 p-4 ring-1 ring-white/10"><I className="h-5 w-5 text-brand-300" aria-hidden /><p className="mt-2 font-semibold">{t}</p><p className="mt-1 text-ink-300">{d}</p></li>
            ))}
          </ul>
        </div>
      </section>
      <section id="loans" className="mx-auto max-w-6xl px-4 pt-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-700">Available where you live</p><h2 className="mt-1 text-3xl font-semibold">Choose your loan</h2><p className="mt-1 text-sm text-ink-500">Only loans we are fully approved to offer in your location are shown. Change your country from the selector at the top of the page.</p></div></div>
        <ProductCards />
      </section>
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-3xl font-semibold">Lending for every stage</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCT_CATEGORIES.map((c) => (
            <Link key={c} href={`/loans/${c}`} className="rounded-2xl bg-white p-6 shadow-card ring-1 ring-ink-100 transition duration-300 hover:-translate-y-1 hover:shadow-premium hover:ring-brand-300">
              <h3 className="font-semibold text-ink-900">{CATEGORY_LABELS[c]}</h3><p className="mt-2 text-sm text-ink-600">{BLURB[c]}</p><span className="mt-3 inline-block text-sm font-medium text-brand-700">Explore →</span>
            </Link>
          ))}
        </div>
      </section>
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-3">
          {[[Globe2, 'Country-aware by design', 'Every market has its own approved rules for identification, disclosures, collections and complaints. What you see reflects where you live.'], [HeartHandshake, 'Support when life changes', 'If you struggle to pay, tell us early. We offer hardship options and treat vulnerable customers with care.'], [Lock, 'You control your data', 'Access, correct, export or ask us to delete your data from your privacy settings, subject to legal retention duties.']].map(([I, t, d]: any) => (
            <div key={t}><I className="h-6 w-6 text-brand-600" aria-hidden /><h3 className="mt-3 font-semibold">{t}</h3><p className="mt-2 text-sm text-ink-600">{d}</p></div>
          ))}
        </div>
      </section>
    </>
  );
}