import { notFound } from 'next/navigation';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES, PRODUCT_TYPES, ProductCategory } from '@lending/shared';
import type { Metadata } from 'next';
import { ProductCards } from '@/components/ProductList';
import { PageHero } from '@/components/site/PageHero';
import { JsonLd } from '@/components/JsonLd';
import { breadcrumbLd } from '@/lib/seo';

export function generateStaticParams() { return PRODUCT_CATEGORIES.map((category) => ({ category })); }
const INFO: Record<string, { who: string; need: string[] }> = {
  PERSONAL: { who: 'Individuals borrowing for personal purposes.', need: ['Proof of identity and address', 'Evidence of income', 'Details of regular expenses and existing credit'] },
  BUSINESS: { who: 'Registered businesses and their authorised representatives.', need: ['Company registration details', 'Beneficial owners and directors (each identified)', 'Recent financial statements and bank statements'] },
  MORTGAGE: { who: 'Home buyers, landlords and developers.', need: ['Identity and income evidence', 'Property details and valuation', 'Deposit or equity information; insurance'] },
  ASSET_BACKED: { who: 'Individuals and businesses financing vehicles, machinery or equipment.', need: ['Asset details and quote/invoice', 'Identity and affordability evidence', 'Insurance on the asset'] },
  EDUCATION: { who: 'Students, professionals and purpose-specific borrowers.', need: ['Enrolment or course details', 'Identity and affordability evidence'] },
  INSTITUTIONAL: { who: 'High-net-worth individuals and institutions.', need: ['Detailed financial disclosure', 'Security and structure documentation', 'Enhanced due diligence'] },
};
export function generateMetadata({ params }: { params: { category: string } }): Metadata {
  const c = params.category as ProductCategory;
  if (!PRODUCT_CATEGORIES.includes(c)) return { title: 'Loans', robots: { index: false } };
  const name = CATEGORY_LABELS[c]; const who = INFO[c]?.who ?? '';
  const title = `${name}: apply online`;
  const description = `${who} Compare ${name.toLowerCase()} available in your country, see amounts, terms and costs upfront, and apply online.`.slice(0, 200);
  return { title, description, alternates: { canonical: `/loans/${c}` }, openGraph: { title, description, url: `/loans/${c}` } };
}
export default function Category({ params }: { params: { category: string } }) {
  const c = params.category as ProductCategory;
  if (!PRODUCT_CATEGORIES.includes(c)) notFound();
  const types = PRODUCT_TYPES.filter((p) => p.category === c);
  return (
    <>
      <PageHero tone="dark" title={CATEGORY_LABELS[c]} crumbs={[['Home', '/'], ['Loans', '/loans'], [CATEGORY_LABELS[c]]]}>{INFO[c].who}</PageHero>
      <div className="wrap section grid gap-12 lg:grid-cols-3 lg:gap-10">
        <div className="lg:col-span-2"><h2 className="mb-6 font-display text-3xl font-normal text-ink-900">Available now in your location</h2><ProductCards category={c} cols={2} /></div>
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl bg-white p-6 shadow-card ring-1 ring-ink-200/70"><h3 className="font-display text-xl font-medium text-ink-900">What you will typically need</h3><ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-6 text-ink-700 marker:text-ink-400">{INFO[c].need.map((n) => <li key={n}>{n}</li>)}</ul><p className="mt-4 text-[13px] leading-5 text-ink-500">Exact requirements depend on your country, employment type and the loan amount, and are shown step by step during your application.</p></div>
          <div className="rounded-2xl bg-white p-6 shadow-card ring-1 ring-ink-200/70"><h3 className="font-display text-xl font-medium text-ink-900">Loan types in this division</h3><ul className="mt-3 divide-y divide-ink-100 text-[15px] text-ink-700">{types.map((t) => <li key={t.code} className="py-2">{t.name}{t.lawfulOnlyWhereAllowed ? <span className="text-ink-500"> (where lawful)</span> : ''}</li>)}</ul></div>
        </aside>
      </div>
    </>
  );
}
