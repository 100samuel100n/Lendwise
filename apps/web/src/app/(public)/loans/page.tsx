import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES, PRODUCT_TYPES } from '@lending/shared';
import { ProductCards } from '@/components/ProductList';
import { PageHero, SectionHead } from '@/components/site/PageHero';
export const metadata = { title: 'Loans: personal, business, mortgage, vehicle, education', description: 'Compare every loan we offer in your country: personal, business, mortgage, asset-backed, education and high-value finance. Costs shown upfront.', alternates: { canonical: '/loans' }, openGraph: { url: '/loans' } };
export default function Loans() {
  return (
    <>
      <PageHero tone="dark" title="Loans available to you">Only loans that are currently open in your country (and state, where relevant) are shown. No account is needed to look.</PageHero>
      <div className="wrap section">
        <ProductCards />
        <SectionHead title="Our lending divisions" className="mt-20 sm:mt-28">Each division has its own loan types, documents and approvals.</SectionHead>
        <ul className="grid gap-x-14 md:grid-cols-2">
          {PRODUCT_CATEGORIES.map((c) => (
            <li key={c} className="border-t border-ink-200">
              <Link href={`/loans/${c}`} className="group -mx-3 flex items-start justify-between gap-6 rounded-xl px-3 py-6 transition-colors hover:bg-white">
                <span><span className="block font-display text-[1.6rem] font-medium leading-tight text-ink-900">{CATEGORY_LABELS[c]}</span><span className="mt-1.5 block text-[15px] leading-6 text-ink-600">{PRODUCT_TYPES.filter((p) => p.category === c).slice(0, 5).map((p) => p.name).join(', ')} and more</span></span>
                <span className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-400 ring-1 ring-inset ring-ink-200 transition group-hover:bg-brand-700 group-hover:text-white group-hover:ring-brand-700"><ArrowUpRight className="h-4 w-4" aria-hidden /><span className="sr-only">Explore {CATEGORY_LABELS[c]}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
