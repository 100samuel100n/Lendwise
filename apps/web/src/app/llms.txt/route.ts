import { PRODUCT_CATEGORIES, CATEGORY_LABELS } from '@lending/shared';
import { absoluteUrl, apiGet, brandName, noindex, seoDescription } from '@/lib/site';
import type { PublicCountry } from '@/lib/seo';

// Rendered on every request so the domain (PUBLIC_WEB_URL) and the list of live countries are always current — never frozen at build time.
export const dynamic = 'force-dynamic';

/** /llms.txt — a plain-text map of the site for AI assistants and answer engines. */
export async function GET() {
  if (noindex()) return new Response('', { status: 404 });
  const countries = ((await apiGet<PublicCountry[]>('/public/countries', 600)) ?? []).filter((c) => c.available);
  const body = [
    `# ${brandName()}`, '', `> ${seoDescription()}`, '', '## Loans',
    ...PRODUCT_CATEGORIES.map((c) => `- [${CATEGORY_LABELS[c]}](${absoluteUrl(`/loans/${c}`)})`), '', '## Where we lend',
    ...(countries.length ? countries.map((c) => `- [${c.name}](${absoluteUrl(`/countries/${c.code}`)}) (${c.currency})`) : [`- [All countries](${absoluteUrl('/countries')})`]), '', '## Help',
    `- [How it works](${absoluteUrl('/how-it-works')})`, `- [Loan calculator](${absoluteUrl('/calculator')})`, `- [Eligibility check](${absoluteUrl('/eligibility')})`, `- [Rates and fees](${absoluteUrl('/rates-and-fees')})`, `- [FAQ](${absoluteUrl('/faq')})`, `- [Security and privacy](${absoluteUrl('/security')})`, `- [Contact](${absoluteUrl('/contact')})`, '',
  ].join('\n');
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}