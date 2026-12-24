import { COUNTRY_META, type CountryMeta } from '@lending/shared/dist/countries';

export type { CountryMeta };
const SORTED: CountryMeta[] = [...COUNTRY_META].sort((a, b) => a.name.localeCompare(b.name));

/**
 * The list of countries for dropdowns. It is bundled with the app (from @lending/shared), so a country selector can never
 * be empty because the API or database is slow, down or unreachable. Whether a market is actually OPEN for lending is a separate,
 * live question answered by GET /public/countries — never infer availability from this list.
 */
export function useCountryMeta(): CountryMeta[] { return SORTED; }
export const countryOptions = (list: CountryMeta[] = SORTED) => list.map((c) => ({ value: c.code, label: c.name }));
