import Link from 'next/link';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES, PRODUCT_TYPES } from '@lending/shared';
import { ProductCards } from '@/components/ProductList';
export const metadata = { title: 'Loans' };
export default function Loans() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-semibold">Loans available to you</h1>
      <p className="mt-2 max-w-2xl text-ink-600">Only loans that are currently open in your country (and region, where relevant) are shown.</p>
      <div className="mt-6"><ProductCards /></div>
      <h2 className="mt-14 text-xl font-semibold">Our lending divisions</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {PRODUCT_CATEGORIES.map((c) => (
          <Link key={c} href={`/loans/${c}`} className="rounded-xl bg-white p-5 ring-1 ring-ink-100 hover:ring-brand-400">
            <h3 className="font-semibold">{CATEGORY_LABELS[c]}</h3>
            <p className="mt-1 text-sm text-ink-600">{PRODUCT_TYPES.filter((p) => p.category === c).slice(0, 5).map((p) => p.name).join(' · ')}…</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
