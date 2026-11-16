import './globals.css';
import type { Metadata } from 'next';

// The Content-Security-Policy uses a per-request nonce (see src/middleware.ts). Next.js can only attach that nonce to its own scripts
// when a page is rendered per request. Statically pre-rendered pages would ship scripts WITHOUT the nonce, the browser would block
// them, and the page would never become interactive (endless "Loading…", buttons that never enable). So render every page dynamically.
export const dynamic = 'force-dynamic';

const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? 'Meridian Credit';
export const metadata: Metadata = { title: { default: `${BRAND} — responsible lending`, template: `%s · ${BRAND}` }, description: 'Clear, regulated lending with transparent costs, strong security and a straightforward process.' };

/** Root layout: only <html>/<body>. The public site, the customer portal (/portal) and the staff console (/admin) each add their own chrome. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}