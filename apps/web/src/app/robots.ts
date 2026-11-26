import type { MetadataRoute } from 'next';
import { absoluteUrl, noindex, siteUrl } from '@/lib/site';

// Rendered on every request so the domain (PUBLIC_WEB_URL) and the list of live countries are always current — never frozen at build time.
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  if (noindex()) return { rules: [{ userAgent: '*', disallow: '/' }] }; // SEO_NOINDEX=true (staging)
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/portal', '/admin', '/api/', '/ws/'] }],
    sitemap: absoluteUrl('/sitemap.xml'),
    host: siteUrl(),
  };
}