import { COUNTRY_BY_CODE, CATEGORY_LABELS } from '@lending/shared';
import { absoluteUrl, brandName, contactEmail, csvEnv, seoDescription } from './site';

export interface PublicCountry { code: string; name: string; currency: string; available: boolean; categories: string[]; aprName?: string; regionLabel?: string }
export interface PublicProduct { id: string; code: string; name: string; category: string; description?: string; currency: string; minAmountMinor: number; maxAmountMinor: number; minTermPeriods: number; maxTermPeriods: number; representativeRatePct: number; secured: boolean }

/** Language-region tag for a market. The site is English, so a German visitor is targeted with "en-DE" (English for Germany). */
export const hreflang = (code: string) => `en-${code.toUpperCase()}`;

export const orgId = () => absoluteUrl('/#organization');

/** Organisation + website entities, added to every page. Deliberately contains NO licence numbers or regulator details. */
export function siteJsonLd(countries: PublicCountry[]) {
  const same = csvEnv('SEO_SOCIAL_LINKS');
  const email = contactEmail();
  return [
    { '@context': 'https://schema.org', '@type': 'FinancialService', '@id': orgId(), name: brandName(), url: absoluteUrl('/'), logo: absoluteUrl('/icon.png'), description: seoDescription(),
      areaServed: countries.filter((c) => c.available).map((c) => ({ '@type': 'Country', name: c.name })),
      ...(email ? { contactPoint: [{ '@type': 'ContactPoint', contactType: 'customer support', email, availableLanguage: ['English'] }] } : {}),
      ...(same.length ? { sameAs: same } : {}) },
    { '@context': 'https://schema.org', '@type': 'WebSite', '@id': absoluteUrl('/#website'), url: absoluteUrl('/'), name: brandName(), inLanguage: 'en', publisher: { '@id': orgId() } },
  ];
}

export const breadcrumbLd = (items: [string, string][]) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absoluteUrl(path) })) });

export const faqLd = (qa: [string, string][]) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

/** One loan product. Uses the representative interest rate only (never an APR claim). Amounts come from the API in minor units. */
export function loanLd(p: PublicProduct, countryCode: string) {
  const exp = ['JPY', 'KRW'].includes(p.currency) ? 0 : 2;
  const c = COUNTRY_BY_CODE[countryCode];
  return { '@context': 'https://schema.org', '@type': 'LoanOrCredit', name: p.name, description: p.description || `${CATEGORY_LABELS[p.category as keyof typeof CATEGORY_LABELS] ?? p.category} from ${brandName()}`, url: absoluteUrl(`/loans/${p.category}`), provider: { '@id': orgId() }, currency: p.currency,
    amount: { '@type': 'MonetaryAmount', currency: p.currency, minValue: p.minAmountMinor / 10 ** exp, maxValue: p.maxAmountMinor / 10 ** exp },
    loanTerm: { '@type': 'QuantitativeValue', minValue: p.minTermPeriods, maxValue: p.maxTermPeriods, unitCode: 'MON' },
    interestRate: p.representativeRatePct, requiredCollateral: p.secured ? 'Secured on an asset' : undefined, areaServed: c ? { '@type': 'Country', name: c.name } : undefined };
}