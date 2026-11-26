/**
 * ONE place that knows the site's address. Set PUBLIC_WEB_URL in the environment (e.g. https://www.example.com) and every canonical link,
 * social-share link, sitemap entry, robots rule, structured-data URL and manifest address follows it. It is read at RUN time (not baked in at
 * build time), so changing the variable and restarting is enough. Fallbacks, in order:
 *   PUBLIC_WEB_URL -> NEXT_PUBLIC_SITE_URL -> RAILWAY_PUBLIC_DOMAIN -> VERCEL_PROJECT_PRODUCTION_URL -> http://localhost:3000
 */
export function siteUrl(): string {
  const raw = process.env.PUBLIC_WEB_URL || process.env.NEXT_PUBLIC_SITE_URL || (process.env.RAILWAY_PUBLIC_DOMAIN && `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`) || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) || 'http://localhost:3000';
  try { return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).origin; } catch { return 'http://localhost:3000'; }
}
export const absoluteUrl = (path = '/') => `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;

export const brandName = () => process.env.NEXT_PUBLIC_BRAND_NAME || 'Meridian Credit';
/** Server-side address of the API (same variable next.config.mjs uses for its /api proxy). */
export const apiBase = () => (process.env.API_URL || 'http://localhost:4000').replace(/\/+$/, '');

/** SEO_NOINDEX=true keeps the whole site out of search engines (use on staging). */
export const noindex = () => process.env.SEO_NOINDEX === 'true';

export const seoDescription = () => process.env.SEO_DESCRIPTION || 'Clear, regulated online loans with transparent costs, secure identity checks and a straightforward application. Personal, business, mortgage, asset-backed and education finance.';
export const csvEnv = (name: string) => (process.env[name] ?? '').split(',').map((x) => x.trim()).filter(Boolean);
export const contactEmail = () => process.env.SEO_CONTACT_EMAIL || process.env.SUPPORT_EMAIL || '';

/** Server-side fetch of public API data (cached briefly so crawlers and visitors get fast, fully rendered pages). */
export async function apiGet<T>(path: string, revalidate = 300): Promise<T | null> {
  try { const r = await fetch(`${apiBase()}/api/v1${path}`, { next: { revalidate } }); return r.ok ? ((await r.json()) as T) : null; } catch { return null; }
}