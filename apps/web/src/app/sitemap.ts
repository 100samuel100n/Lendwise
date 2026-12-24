import type { MetadataRoute } from 'next';
import { PRODUCT_CATEGORIES } from '@lending/shared';
import { absoluteUrl, apiGet, noindex } from '@/lib/site';
import { hreflang, type PublicCountry } from '@/lib/seo';

// Rendered on every request so the domain (PUBLIC_WEB_URL) and the list of live countries are always current — never frozen at build time.
export const dynamic = 'force-dynamic';

const BOOT = new Date(); // changes when you deploy, not on every request (a constantly changing lastmod is ignored by search engines)

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (noindex()) return [];
  const countries = ((await apiGet<PublicCountry[]>('/public/countries', 600)) ?? []).filter((c) => c.available);
  const fixed: [string, number, MetadataRoute.Sitemap[number]['changeFrequency']][] = [['/', 1, 'weekly'], ['/loans', 0.9, 'weekly'], ['/countries', 0.8, 'weekly'], ['/how-it-works', 0.7, 'monthly'], ['/calculator', 0.8, 'monthly'], ['/eligibility', 0.7, 'monthly'], ['/rates-and-fees', 0.7, 'monthly'], ['/faq', 0.6, 'monthly'], ['/about', 0.5, 'yearly'], ['/security', 0.5, 'yearly'], ['/contact', 0.5, 'yearly'], ['/complaints', 0.4, 'yearly'], ['/legal/privacy', 0.3, 'yearly'], ['/legal/terms', 0.3, 'yearly'], ['/legal/cookies', 0.2, 'yearly']];
  const languages: Record<string, string> = Object.fromEntries(countries.map((c) => [hreflang(c.code), absoluteUrl(`/countries/${c.code}`)]));
  return [
    ...fixed.map(([p, priority, changeFrequency]) => ({ url: absoluteUrl(p), lastModified: BOOT, changeFrequency, priority })),
    ...PRODUCT_CATEGORIES.map((c) => ({ url: absoluteUrl(`/loans/${c}`), lastModified: BOOT, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...countries.map((c) => ({ url: absoluteUrl(`/countries/${c.code}`), lastModified: BOOT, changeFrequency: 'weekly' as const, priority: 0.8, alternates: { languages } })),
  ];
}