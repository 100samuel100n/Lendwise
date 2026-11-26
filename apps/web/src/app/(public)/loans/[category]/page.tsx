import { notFound } from 'next/navigation';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES, PRODUCT_TYPES, ProductCategory } from '@lending/shared';
import type { Metadata } from 'next';
import { ProductCards } from '@/components/ProductList';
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
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-semibold">{CATEGORY_LABELS[c]}</h1>
      <p className="mt-2 text-ink-600">{INFO[c].who}</p>
      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2"><h2 className="mb-3 text-lg font-semibold">Available now in your location</h2><ProductCards category={c} /></div>
        <aside className="space-y-6">
          <div className="rounded-xl bg-white p-5 ring-1 ring-ink-100"><h3 className="font-semibold">What you will typically need</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-600">{INFO[c].need.map((n) => <li key={n}>{n}</li>)}</ul><p className="mt-3 text-xs text-ink-500">Exact requirements depend on your country, employment type and the loan amount, and are shown step by step during your application.</p></div>
          <div className="rounded-xl bg-white p-5 ring-1 ring-ink-100"><h3 className="font-semibold">Loan types in this division</h3><ul className="mt-2 space-y-1 text-sm text-ink-600">{types.map((t) => <li key={t.code}>{t.name}{t.lawfulOnlyWhereAllowed ? ' (where lawful)' : ''}</li>)}</ul></div>
        </aside>
      </div>
    </div>
  );
}