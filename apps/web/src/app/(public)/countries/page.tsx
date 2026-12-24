'use client';
import { COUNTRY_GROUPS } from '@lending/shared';
import Link from 'next/link';
import { Badge, Spinner } from '@lending/ui';
import { CATEGORY_LABELS } from '@lending/shared';
import { useCountry } from '@/lib/country';
import { PageHero } from '@/components/site/PageHero';

export default function Countries() {
  const { countries, setCountry, country } = useCountry();
  if (!countries) return <Spinner />;
  const open = countries.filter((c) => c.available).length;
  return (
    <>
      <PageHero tone="dark" title="Where we lend">Each country is a separate market with its own legal permissions and approvals. We only open a market, or a state, province or loan type within it, after compliance has approved it. <span className="font-semibold text-white">{open} of {countries.length}</span> markets are open today.</PageHero>
      <div className="wrap section">
        {COUNTRY_GROUPS.map((g) => (
          <section key={g} className="mb-14 last:mb-0" aria-labelledby={`g-${g}`}>
            <h2 id={`g-${g}`} className="font-display text-3xl font-normal text-ink-900">{g}</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {countries.filter((c) => c.group === g).map((c) => (
                <div key={c.code} className={`flex flex-col rounded-2xl bg-white p-5 shadow-card ring-1 transition-shadow hover:shadow-lift ${country === c.code ? 'ring-2 ring-brand-600' : 'ring-ink-200/80'}`}>
                  <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-display text-xl font-medium leading-snug text-ink-900">{c.name}</p><p className="mt-0.5 text-[13px] text-ink-500">{c.currency} · {c.languages.join(', ')}</p></div>{c.available ? <Badge tone="ok">Available</Badge> : <Badge>Coming soon</Badge>}</div>
                  {c.available && <div className="mt-4 flex flex-wrap gap-1.5">{c.categories.map((x) => <span key={x} className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-800 ring-1 ring-inset ring-brand-200">{(CATEGORY_LABELS as any)[x]}</span>)}</div>}
                  {c.available && c.regionsAvailable.length > 0 && <p className="mt-3 text-[13px] leading-5 text-ink-500">{c.regionLabel}s: {c.regionsAvailable.join(', ')}</p>}
                  <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-5">
                    <button type="button" onClick={() => setCountry(c.code)} aria-pressed={country === c.code} className="rounded-md py-1 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">{country === c.code ? 'Selected ✓' : `Use ${c.name}`}</button>
                    {c.available && <Link href={`/countries/${c.code}`} className="py-1 text-sm font-semibold text-ink-700 underline-offset-4 hover:underline">Country page</Link>}
                    {c.available && country === c.code && <Link href="/loans" className="py-1 text-sm font-semibold text-ink-700 underline-offset-4 hover:underline">View loans</Link>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
