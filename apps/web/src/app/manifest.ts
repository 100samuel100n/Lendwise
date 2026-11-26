import type { MetadataRoute } from 'next';
import { brandName, seoDescription } from '@/lib/site';

// Rendered on every request so the domain (PUBLIC_WEB_URL) and the list of live countries are always current — never frozen at build time.
export const dynamic = 'force-dynamic';

export default function manifest(): MetadataRoute.Manifest {
  return { name: brandName(), short_name: brandName().split(' ')[0], description: seoDescription(), start_url: '/', scope: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#0f766e', lang: 'en', categories: ['finance'] };
}