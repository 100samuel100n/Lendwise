import './globals.css';
import type { Metadata } from 'next';

const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? 'Meridian Credit';
export const metadata: Metadata = { title: { default: `${BRAND} — responsible lending`, template: `%s · ${BRAND}` }, description: 'Clear, regulated lending with transparent costs, strong security and a straightforward process.' };

/** Root layout: only <html>/<body>. The public site, the customer portal (/portal) and the staff console (/admin) each add their own chrome. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
