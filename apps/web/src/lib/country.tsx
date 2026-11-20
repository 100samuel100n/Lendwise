'use client';
import * as React from 'react';
import { api } from '@lending/api-client';
import { COUNTRY_META } from '@lending/shared/dist/countries';

export interface CountryInfo { code: string; name: string; group: string; currency: string; languages: string[]; aprName: string; regionLabel: string; regions: { code: string; name: string }[]; available: boolean; categories: string[]; regionsAvailable: string[]; authorizations: { authority: string; type: string; reference: string }[] }
interface Ctx { country: string | null; region: string | null; setCountry: (c: string) => void; setRegion: (r: string | null) => void; countries: CountryInfo[]; availabilityKnown: boolean; availabilityError: boolean; current: CountryInfo | null }

/** Every country, bundled with the app. Availability (is lending open there?) is layered on top once the API answers. */
const BASE: CountryInfo[] = COUNTRY_META.map((c) => ({ code: c.code, name: c.name, group: c.group, currency: c.currency, languages: c.languages, aprName: c.aprName, regionLabel: c.regionLabel, regions: c.regions, available: false, categories: [], regionsAvailable: [], authorizations: [] }));

const C = React.createContext<Ctx>({ country: null, region: null, setCountry: () => {}, setRegion: () => {}, countries: BASE, availabilityKnown: false, availabilityError: false, current: null });
export const useCountry = () => React.useContext(C);

export function CountryProvider({ children }: { children: React.ReactNode }) {
  const [country, setC] = React.useState<string | null>(null);
  const [region, setR] = React.useState<string | null>(null);
  const [countries, setCountries] = React.useState<CountryInfo[]>(BASE);
  const [availabilityKnown, setKnown] = React.useState(false);
  const [availabilityError, setErrored] = React.useState(false);
  React.useEffect(() => {
    let stored: string | null = null;
    try { stored = localStorage.getItem('country'); setC(stored); setR(localStorage.getItem('region')); } catch { /* storage unavailable */ }
    let alive = true;
    // First visit: preselect the visitor's country from their IP (approximate; they can change it, and nothing is saved until they do)
    if (!stored) api<{ country: string | null; region: string | null }>('/public/geo').then((g) => {
      const c = BASE.find((x) => x.code === g?.country); if (!alive || !c) return; setC(c.code); if (g.region && c.regions.some((r) => r.code === g.region)) setR(g.region);
    }).catch(() => undefined);
    api<Partial<CountryInfo>[]>('/public/countries')
      .then((live) => {
        if (!alive || !Array.isArray(live)) return;
        const byCode = new Map(live.map((l) => [l.code, l]));
        setCountries(BASE.map((b) => ({ ...b, ...(byCode.get(b.code) ?? {}) }) as CountryInfo));
        setKnown(true);
      })
      .catch(() => alive && setErrored(true)); // the list stays populated from bundled data; only live availability is missing
    return () => { alive = false; };
  }, []);
  const setCountry = (c: string) => { setC(c || null); setR(null); try { if (c) localStorage.setItem('country', c); else localStorage.removeItem('country'); localStorage.removeItem('region'); } catch { /* ignore */ } };
  const setRegion = (r: string | null) => { setR(r); try { if (r) localStorage.setItem('region', r); else localStorage.removeItem('region'); } catch { /* ignore */ } };
  const current = countries.find((x) => x.code === country) ?? null;
  return <C.Provider value={{ country, region, setCountry, setRegion, countries, availabilityKnown, availabilityError, current }}>{children}</C.Provider>;
}
