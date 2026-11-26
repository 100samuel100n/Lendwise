import Link from 'next/link';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES, PRODUCT_TYPES } from '@lending/shared';
import { ProductCards } from '@/components/ProductList';
export const metadata = { title: 'Loans: personal, business, mortgage, vehicle, education', description: 'Compare every loan we offer in your country: personal, business, mortgage, asset-backed, education and high-value finance. Costs shown upfront.', alternates: { canonical: '/loans' }, openGraph: { url: '/loans' } };
export default function Loans() {
  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-ink-900 via-ink-800 to-brand-900 text-white">
        <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-400/20 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-4 py-14"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-200">Loans</p><h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">Loans available to you</h1><p className="mt-3 max-w-2xl text-ink-200">Only loans that are currently open in your country (and state, where relevant) are shown. No account is needed to look.</p></div>
      </section>
      <div className="mx-auto max-w-6xl px-4 py-10">
        <ProductCards />
        <h2 className="mt-16 font-display text-2xl font-semibold text-ink-900">Our lending divisions</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {PRODUCT_CATEGORIES.map((c) => (
            <Link key={c} href={`/loans/${c}`} className="group rounded-2xl bg-white p-6 shadow-card ring-1 ring-ink-100 transition hover:-translate-y-0.5 hover:shadow-premium hover:ring-brand-300">
              <h3 className="font-display text-lg font-semibold text-ink-900">{CATEGORY_LABELS[c]}</h3>
              <p className="mt-1 text-sm text-ink-600">{PRODUCT_TYPES.filter((p) => p.category === c).slice(0, 5).map((p) => p.name).join(' · ')}…</p>
              <span className="mt-3 inline-block text-sm font-semibold text-brand-700 group-hover:underline">Explore →</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}