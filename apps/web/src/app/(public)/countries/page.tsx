'use client';
import { COUNTRY_GROUPS } from '@lending/shared';
import { Badge, Card, Spinner } from '@lending/ui';
import { CATEGORY_LABELS } from '@lending/shared';
import { useCountry } from '@/lib/country';

export default function Countries() {
  const { countries, setCountry } = useCountry();
  if (!countries) return <Spinner />;
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-semibold">Where we lend</h1>
      <p className="mt-2 max-w-3xl text-ink-600">Each country is a separate market with its own legal permissions, rules and approvals. We only open a market — or a state, province or loan type within it — after compliance has completed and approved its configuration. Markets below marked “coming soon” are not yet open.</p>
      {COUNTRY_GROUPS.map((g) => (
        <section key={g} className="mt-8"><h2 className="text-lg font-semibold">{g}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {countries.filter((c) => c.group === g).map((c) => (
              <Card key={c.code}><div className="flex items-start justify-between"><div><p className="font-semibold">{c.name}</p><p className="text-xs text-ink-500">{c.currency} · {c.languages.join(', ')}</p></div>{c.available ? <Badge tone="ok">Available</Badge> : <Badge>Coming soon</Badge>}</div>
                {c.available && <p className="mt-2 text-xs text-ink-600">{c.categories.map((x) => (CATEGORY_LABELS as any)[x]).join(' · ')}</p>}
                {c.available && c.regionsAvailable.length > 0 && <p className="mt-1 text-xs text-ink-500">{c.regionLabel}s: {c.regionsAvailable.join(', ')}</p>}
                <button onClick={() => setCountry(c.code)} className="mt-3 text-sm font-medium text-brand-700">Use {c.name}</button></Card>
            ))}
          </div></section>
      ))}
    </div>
  );
}
