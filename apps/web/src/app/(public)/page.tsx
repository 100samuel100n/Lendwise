import Link from 'next/link';
import { ArrowRight, ArrowUpRight, FileCheck2, Globe2, HeartHandshake, Lock, Scale, ShieldCheck } from 'lucide-react';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES } from '@lending/shared';
import { buttonStyles } from '@lending/ui';
import type { Metadata } from 'next';
import { ProductCards } from '@/components/ProductList';
import { Rosette, SectionHead } from '@/components/site/PageHero';
import { apiGet } from '@/lib/site';
import type { PublicCountry } from '@/lib/seo';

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

const COMMITMENTS: [typeof ShieldCheck, string, string][] = [
  [ShieldCheck, 'Regulated markets only', 'We only lend where we hold the permissions to do so.'],
  [Scale, 'Affordability first', 'We assess whether repayments are sustainable for you.'],
  [Lock, 'Encrypted and private', 'Sensitive identifiers are tokenised in a separate vault.'],
  [FileCheck2, 'Transparent costs', 'APR, total cost and schedule are shown before you accept.'],
];

const PRINCIPLES: [typeof Globe2, string, string][] = [
  [Globe2, 'Country-aware by design', 'Every market has its own approved rules for identification, disclosures, collections and complaints. What you see reflects where you live.'],
  [HeartHandshake, 'Support when life changes', 'If you struggle to pay, tell us early. We offer hardship options and treat vulnerable customers with care.'],
  [Lock, 'You control your data', 'Access, correct, export or ask us to delete your data from your privacy settings, subject to legal retention duties.'],
];

export default async function Home() {
  // Live, cached for ten minutes. If the API is unreachable the panel simply isn't shown.
  const markets = (await apiGet<PublicCountry[]>('/public/countries', 600)) ?? [];
  const open = markets.filter((c) => c.available);
  return (
    <>
      <section className="on-dark relative isolate overflow-hidden bg-brand-950 text-white">
        <div aria-hidden className="absolute -right-72 top-1/2 -z-10 h-[46rem] w-[46rem] -translate-y-1/2 animate-seal-in lg:-right-32 lg:h-[58rem] lg:w-[58rem]">
          <Rosette className="inset-0 h-full w-full bg-accent-300/[.11] md:animate-slow-turn lg:bg-accent-300/[.2]" />
        </div>
        <div className="wrap grid gap-14 pb-14 pt-16 sm:pt-24 lg:grid-cols-[1.2fr_.8fr] lg:items-center lg:gap-10 lg:pb-20 lg:pt-28">
          <div>
            <h1 className="max-w-[16ch] font-display text-[2.9rem] font-normal leading-[1.03] text-white sm:text-[4.25rem]">Borrowing that is clear, fair and secure.</h1>
            <p className="mt-6 max-w-xl text-[1.0625rem] leading-7 text-ink-200 sm:text-lg sm:leading-8">Apply online, see the full cost before you commit, and get a decision based on affordability, not just income. We check identity carefully and encrypt your data in transit and at rest.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/register" className={buttonStyles({ variant: 'onDark', size: 'lg' })}>Start an application<ArrowRight className="h-4 w-4" aria-hidden /></Link>
              <Link href="/calculator" className={buttonStyles({ variant: 'outlineOnDark', size: 'lg' })}>Try the calculator</Link>
            </div>
            <p className="mt-6 max-w-xl text-[13px] leading-5 text-ink-300">Checking your options is not a commitment. Examples are illustrations only; the rate you are offered depends on your circumstances.</p>
          </div>
          {open.length > 0 && (
            <aside aria-label="Where we lend today" className="rounded-2xl border border-white/15 bg-brand-950/75 p-6 backdrop-blur-md lg:ml-auto lg:w-full lg:max-w-sm">
              <h2 className="font-display text-2xl font-normal leading-tight text-white">Lending today in {open.length} {open.length === 1 ? 'country' : 'countries'}</h2>
              <ul className="mt-5 divide-y divide-white/10 border-y border-white/10 text-[15px]">
                {open.slice(0, 5).map((c) => (
                  <li key={c.code}><Link href={`/countries/${c.code}`} className="flex items-center justify-between gap-4 py-3 text-white transition-colors hover:text-accent-200"><span>{c.name}</span><span className="tabular-nums text-ink-300">{c.currency}</span></Link></li>
                ))}
              </ul>
              <Link href="/countries" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent-300 underline-offset-4 hover:text-accent-200 hover:underline">{open.length > 5 ? `All ${markets.length} markets` : 'Where we lend'}<ArrowUpRight className="h-4 w-4" aria-hidden /></Link>
            </aside>
          )}
        </div>
        <div className="wrap pb-14 sm:pb-20">
          <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
            {COMMITMENTS.map(([I, t, d]) => (
              <li key={t} className="border-t border-white/15 pb-6 pt-5"><I className="h-5 w-5 text-accent-300" aria-hidden /><h2 className="mt-3 font-sans text-[15px] font-semibold tracking-normal text-white">{t}</h2><p className="mt-1.5 text-sm leading-6 text-ink-300">{d}</p></li>
            ))}
          </ul>
        </div>
      </section>

      <section id="loans" className="wrap section">
        <SectionHead title="Choose your loan">Only loans we are fully approved to offer where you live are shown. Change your country with the selector in the header or menu.</SectionHead>
        <ProductCards />
      </section>

      <section className="border-y border-ink-200/80 bg-white">
        <div className="wrap section">
          <SectionHead title="Lending for every stage">From a first personal loan to structured facilities for institutions.</SectionHead>
          <ul className="grid gap-x-14 lg:grid-cols-2">
            {PRODUCT_CATEGORIES.map((c) => (
              <li key={c} className="border-t border-ink-200">
                <Link href={`/loans/${c}`} className="group -mx-3 flex items-start justify-between gap-6 rounded-xl px-3 py-6 transition-colors hover:bg-ink-50">
                  <span><span className="block font-display text-[1.6rem] font-medium leading-tight text-ink-900">{CATEGORY_LABELS[c]}</span><span className="mt-1.5 block max-w-md text-[15px] leading-6 text-ink-600">{BLURB[c]}</span></span>
                  <span className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-400 ring-1 ring-inset ring-ink-200 transition group-hover:bg-brand-700 group-hover:text-white group-hover:ring-brand-700"><ArrowUpRight className="h-4 w-4" aria-hidden /><span className="sr-only">Explore {CATEGORY_LABELS[c]}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="wrap section">
        <SectionHead title="How we approach lending" />
        <div className="grid gap-10 md:grid-cols-3 md:gap-8">
          {PRINCIPLES.map(([I, t, d]) => (
            <div key={t} className="border-t-2 border-brand-700 pt-6"><I className="h-6 w-6 text-brand-700" aria-hidden /><h3 className="mt-4 font-display text-2xl font-medium leading-snug text-ink-900">{t}</h3><p className="mt-3 text-[15px] leading-7 text-ink-600">{d}</p></div>
          ))}
        </div>
      </section>

      <section className="wrap pb-16 sm:pb-24">
        <div className="on-dark relative isolate overflow-hidden rounded-3xl bg-brand-900 px-6 py-14 text-white sm:px-14 sm:py-16">
          <Rosette className="-bottom-56 -right-40 -z-10 h-[34rem] w-[34rem] bg-accent-300/[.16]" />
          <h2 className="max-w-xl font-display text-[2rem] font-normal leading-[1.1] text-white sm:text-5xl">See the full cost before you decide.</h2>
          <p className="mt-4 max-w-lg text-[17px] leading-7 text-ink-200">The calculator uses the same pricing as real offers and needs no account. Start an application when you are ready.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/calculator" className={buttonStyles({ variant: 'onDark', size: 'lg' })}>Open the calculator</Link>
            <Link href="/register" className={buttonStyles({ variant: 'outlineOnDark', size: 'lg' })}>Create an account</Link>
          </div>
        </div>
      </section>
    </>
  );
}
