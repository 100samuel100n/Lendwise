'use client';
import { COUNTRY_GROUPS } from '@lending/shared';
import Link from 'next/link';
import { Badge, Spinner } from '@lending/ui';
import { CATEGORY_LABELS } from '@lending/shared';
import { useCountry } from '@/lib/country';

export default function Countries() {
  const { countries, setCountry, country } = useCountry();
  if (!countries) return <Spinner />;
  const open = countries.filter((c) => c.available).length;
  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-ink-900 via-ink-800 to-brand-900 text-white">
        <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-400/20 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-4 py-14"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-200">Coverage</p><h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">Where we lend</h1>
          <p className="mt-3 max-w-3xl text-ink-200">Each country is a separate market with its own legal permissions and approvals. We only open a market — or a state, province or loan type within it — after compliance has approved it. <span className="font-semibold text-white">{open} of {countries.length}</span> markets are open today.</p></div>
      </section>
      <div className="mx-auto max-w-6xl px-4 py-10">
        {COUNTRY_GROUPS.map((g) => (
          <section key={g} className="mb-10"><h2 className="text-lg font-semibold text-ink-900">{g}</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {countries.filter((c) => c.group === g).map((c) => (
                <div key={c.code} className={`flex flex-col rounded-2xl bg-white p-5 shadow-card ring-1 transition hover:-translate-y-0.5 hover:shadow-premium ${country === c.code ? 'ring-2 ring-brand-500' : c.available ? 'ring-ok-600/25' : 'ring-ink-100'}`}>
                  <div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-ink-900">{c.name}</p><p className="text-xs text-ink-500">{c.currency} · {c.languages.join(', ')}</p></div>{c.available ? <Badge tone="ok">Available</Badge> : <Badge>Coming soon</Badge>}</div>
                  {c.available && <div className="mt-3 flex flex-wrap gap-1.5">{c.categories.map((x) => <span key={x} className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-medium text-brand-800 ring-1 ring-inset ring-brand-200">{(CATEGORY_LABELS as any)[x]}</span>)}</div>}
                  {c.available && c.regionsAvailable.length > 0 && <p className="mt-2 text-xs text-ink-500">{c.regionLabel}s: {c.regionsAvailable.join(', ')}</p>}
                  <div className="mt-auto pt-4"><button onClick={() => setCountry(c.code)} className="text-sm font-semibold text-brand-700 hover:underline">{country === c.code ? 'Selected ✓' : `Use ${c.name}`}</button>{c.available && country === c.code && <Link href="/loans" className="ml-4 text-sm font-semibold text-ink-700 hover:underline">View loans →</Link>}</div>
                </div>
              ))}
            </div></section>
        ))}
      </div>
    </div>
  );
}