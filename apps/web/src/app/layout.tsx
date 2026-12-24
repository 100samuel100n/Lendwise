import './globals.css';
import type { Metadata, Viewport } from 'next';
import { JsonLd } from '@/components/JsonLd';
import { apiGet, brandName, noindex, seoDescription, siteUrl } from '@/lib/site';
import { siteJsonLd, type PublicCountry } from '@/lib/seo';
import { Instrument_Sans, Newsreader } from 'next/font/google';

// International audience: Latin Extended covers names and places in Central/Eastern European, Turkish and many other languages.
const sans = Instrument_Sans({ subsets: ['latin', 'latin-ext'], variable: '--font-sans', display: 'swap' });
const display = Newsreader({ subsets: ['latin', 'latin-ext'], variable: '--font-display', display: 'swap', axes: ['opsz'] });

// The Content-Security-Policy uses a per-request nonce (see src/middleware.ts). Next.js can only attach that nonce to its own scripts
// when a page is rendered per request. Statically pre-rendered pages would ship scripts WITHOUT the nonce, the browser would block
// them, and the page would never become interactive (endless "Loading…", buttons that never enable). So render every page dynamically.
export const dynamic = 'force-dynamic';

/** Title, description, social cards, robots and search-console verification. The address comes from PUBLIC_WEB_URL (see lib/site.ts). */
export async function generateMetadata(): Promise<Metadata> {
  const brand = brandName(); const description = seoDescription();
  const title = `${brand} | Online loans: personal, business, mortgage and more`;
  const v = { google: process.env.GOOGLE_SITE_VERIFICATION, other: { ...(process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : {}), ...(process.env.YANDEX_VERIFICATION ? { 'yandex-verification': process.env.YANDEX_VERIFICATION } : {}), ...(process.env.PINTEREST_VERIFICATION ? { 'p:domain_verify': process.env.PINTEREST_VERIFICATION } : {}) } };
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s | ${brand}` },
    description, applicationName: brand, category: 'finance',
    keywords: ['online loans', 'personal loan', 'business loan', 'mortgage', 'vehicle finance', 'education loan', 'loan calculator', 'apply for a loan online', 'responsible lending'],
    openGraph: { type: 'website', siteName: brand, title, description, url: '/', locale: 'en_US' },
    twitter: { card: 'summary_large_image', title, description, ...(process.env.SEO_TWITTER_HANDLE ? { site: process.env.SEO_TWITTER_HANDLE, creator: process.env.SEO_TWITTER_HANDLE } : {}) },
    robots: noindex() ? { index: false, follow: false } : { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
    verification: v, formatDetection: { telephone: false, email: false, address: false },
  };
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#072e2c' };

/** Root layout: only <html>/<body>. The public site, the customer portal (/portal) and the staff console (/admin) each add their own chrome. */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const countries = (await apiGet<PublicCountry[]>('/public/countries', 600)) ?? [];
  return <html lang="en" className={`${sans.variable} ${display.variable}`}><body><JsonLd data={siteJsonLd(countries)} />{children}</body></html>;
}