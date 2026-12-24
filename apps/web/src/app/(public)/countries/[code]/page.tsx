import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CATEGORY_LABELS, COUNTRY_BY_CODE, PRODUCT_CATEGORIES } from '@lending/shared';
import { ArrowRight } from 'lucide-react';
import { buttonStyles } from '@lending/ui';
import { JsonLd } from '@/components/JsonLd';
import { FaqList } from '@/components/site/Faq';
import { PageHero } from '@/components/site/PageHero';
import { apiGet, brandName, noindex } from '@/lib/site';
import { breadcrumbLd, faqLd, hreflang, loanLd, type PublicCountry, type PublicProduct } from '@/lib/seo';

/**
 * One crawlable landing page per market: /countries/US, /countries/GB … Rendered on the server with the live products for that country,
 * so search engines (and people on slow connections) get the full content in the first response. Contains no licence or regulator details.
 */
const money = (minor: number, currency: string) => new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(minor / (['JPY', 'KRW'].includes(currency) ? 1 : 100));
const label = (c: string) => CATEGORY_LABELS[c as keyof typeof CATEGORY_LABELS] ?? c;

async function load(code: string) {
  const c = COUNTRY_BY_CODE[code.toUpperCase()];
  if (!c) return null;
  const [markets, products] = await Promise.all([apiGet<PublicCountry[]>('/public/countries', 600), apiGet<PublicProduct[]>(`/public/products?country=${c.code}`, 300)]);
  const state = (markets ?? []).find((m) => m.code === c.code);
  return { c, markets: markets ?? [], available: !!state?.available, products: (products ?? []).sort((a, b) => PRODUCT_CATEGORIES.indexOf(a.category as any) - PRODUCT_CATEGORIES.indexOf(b.category as any)) };
}

export async function generateMetadata({ params }: { params: { code: string } }): Promise<Metadata> {
  const d = await load(params.code);
  if (!d) return { title: 'Country not found', robots: { index: false } };
  const cats = [...new Set(d.products.map((p) => label(p.category).toLowerCase()))];
  const list = cats.length ? cats.slice(0, 4).join(', ') : 'loans';
  const title = d.available ? `Loans in ${d.c.name}: ${cats.slice(0, 3).join(', ') || 'personal, business, mortgage'}` : `Loans in ${d.c.name}`;
  const description = d.available ? `Apply online for ${list} in ${d.c.name}. Amounts in ${d.c.currency}, costs shown upfront, secure identity checks. See what you could borrow.` : `We are not lending in ${d.c.name} yet. See where ${brandName()} is available.`;
  const languages: Record<string, string> = { 'x-default': '/countries' };
  for (const m of d.markets.filter((x) => x.available)) languages[hreflang(m.code)] = `/countries/${m.code}`;
  return { title, description, alternates: { canonical: `/countries/${d.c.code}`, languages }, openGraph: { title, description, url: `/countries/${d.c.code}`, type: 'website', locale: `en_${d.c.code}` }, robots: d.available && !noindex() ? { index: true, follow: true } : { index: false, follow: true } };
}

export default async function CountryPage({ params }: { params: { code: string } }) {
  const d = await load(params.code);
  if (!d) notFound();
  const { c, products, markets, available } = d;
  const cats = [...new Set(products.map((p) => p.category))];
  const apr = c.aprName ?? 'APR';
  const faq: [string, string][] = available ? [
    [`Can I get a loan in ${c.name}?`, `Yes. We currently offer ${cats.map((x) => label(x).toLowerCase()).join(', ')} in ${c.name}, in ${c.currency}. Approval depends on your circumstances, identity checks and an affordability assessment.`],
    [`What types of loans are available in ${c.name}?`, `${cats.map((x) => label(x)).join(', ')}. Each has its own amounts, terms and documents, shown on this page and on the loan pages.`],
    [`How do I apply for a loan in ${c.name}?`, 'Create an account, choose a loan, complete your details, verify your identity with your ID and a short facial check, review your costs, and sign electronically. You can save your progress and return at any time.'],
    ['What documents will I need?', 'A government-issued photo ID, proof of address and evidence of income are typical. Business and secured loans need extra documents, which the application lists for you.'],
    [`How is the cost of a loan shown in ${c.name}?`, `Every offer shows the interest rate, fees, the ${apr} and the total you will repay before you decide. The cost of borrowing is shown in ${c.currency}.`],
    ['Will checking my options affect my credit score?', 'Using the calculator or the eligibility check does not touch your credit file. A credit report is only requested after you give permission during an application.'],
  ] : [];
  const others = markets.filter((m) => m.available && m.code !== c.code);
  return (
    <>
      <JsonLd data={[breadcrumbLd([['Home', '/'], ['Countries', '/countries'], [c.name, `/countries/${c.code}`]]), ...(faq.length ? [faqLd(faq)] : []), ...products.map((p) => loanLd(p, c.code))]} />
      <PageHero tone="dark" title={available ? `Loans in ${c.name}` : `${brandName()} in ${c.name}`} crumbs={[['Home', '/'], ['Countries', '/countries'], [c.name]]}
        actions={available ? <><Link href="/register" className={buttonStyles({ variant: 'onDark', size: 'lg' })}>Apply now</Link><Link href="/calculator" className={buttonStyles({ variant: 'outlineOnDark', size: 'lg' })}>Loan calculator</Link></> : undefined}>
        {available ? `Borrow in ${c.currency} with costs shown upfront. Compare ${cats.map((x) => label(x).toLowerCase()).join(', ')} and apply online in minutes.` : `We are not lending in ${c.name} yet. We open a country only when we are fully approved to lend there.`}
      </PageHero>
      <div className="wrap section">
        {available ? (<>
          <h2 className="font-display text-3xl font-normal text-ink-900 sm:text-4xl">Loans available in {c.name}</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {products.map((p) => (
              <article key={p.id} className="flex flex-col rounded-2xl bg-white p-6 shadow-card ring-1 ring-ink-200/80">
                <p className="text-sm font-medium text-brand-700">{label(p.category)}</p>
                <h3 className="mt-2 font-display text-2xl font-medium leading-tight text-ink-900">{p.name}</h3>
                {p.description && <p className="mt-2 text-[15px] leading-6 text-ink-600">{p.description}</p>}
                <dl className="mt-5 divide-y divide-ink-100 border-y border-ink-100 text-sm">
                  <div className="flex items-baseline justify-between gap-4 py-3"><dt className="text-ink-500">Amount</dt><dd className="text-right font-medium tabular-nums text-ink-900">{money(p.minAmountMinor, p.currency)} to {money(p.maxAmountMinor, p.currency)}</dd></div>
                  <div className="flex items-baseline justify-between gap-4 py-3"><dt className="text-ink-500">Term</dt><dd className="font-medium tabular-nums text-ink-900">{p.minTermPeriods} to {p.maxTermPeriods} months</dd></div>
                  <div className="flex items-baseline justify-between gap-4 py-3"><dt className="text-ink-500">Representative rate</dt><dd className="font-medium tabular-nums text-ink-900">from {p.representativeRatePct.toFixed(2)}% {p.secured ? '(secured)' : ''}</dd></div>
                </dl>
                <Link href={`/loans/${p.category}`} className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">Details for {label(p.category).toLowerCase()} loans<ArrowRight className="h-4 w-4" aria-hidden /></Link>
              </article>
            ))}
          </div>
          <p className="mt-5 max-w-3xl text-[13px] leading-5 text-ink-500">Rates are representative and your own rate depends on your circumstances. Borrowing has costs and obligations; loans are subject to status, identity and affordability checks.</p>
          <section className="mt-20" aria-labelledby="how"><h2 id="how" className="font-display text-3xl font-normal text-ink-900 sm:text-4xl">How borrowing works in {c.name}</h2>
            <ol className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">{['Create your account', 'Tell us about you and what you need', 'Verify your identity securely', 'Review your costs and sign online'].map((st, i) => <li key={st} className="border-t-2 border-brand-700 pt-4"><span className="font-display text-lg text-brand-700">{i + 1}</span><p className="mt-1 text-base leading-6 text-ink-800">{st}</p></li>)}</ol></section>
          <section className="mt-20" aria-labelledby="faq"><h2 id="faq" className="font-display text-3xl font-normal text-ink-900 sm:text-4xl">Questions about borrowing in {c.name}</h2>
            <div className="mt-8 max-w-3xl"><FaqList items={faq} /></div></section>
        </>) : <p className="max-w-xl text-lg leading-8 text-ink-700">Check back soon, or see the countries where you can borrow today.</p>}
        {others.length > 0 && <section className="mt-20"><h2 className="font-display text-2xl font-medium text-ink-900">We also lend in</h2><ul className="mt-4 flex flex-wrap gap-2">{others.map((m) => <li key={m.code}><Link href={`/countries/${m.code}`} className="inline-block rounded-full bg-white px-4 py-2 text-sm text-ink-700 ring-1 ring-ink-300 transition hover:text-brand-800 hover:ring-brand-600">{m.name}</Link></li>)}</ul></section>}
      </div>
    </>
  );
}
