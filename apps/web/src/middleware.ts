import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';


const inArea = (path: string, area: string) => path === area || path.startsWith(area + '/');

/**
 * 1. Per-request CSP nonce (no 'unsafe-inline' for scripts).
 * 2. Role gate (fast path): the platform has ONE url, and the signed-in role decides where you belong.
 *    - /admin/*  needs a staff session cookie; a customer-only browser is sent to /portal, nobody else to /login.
 *    - /portal/* needs a customer session cookie; a staff-only browser is sent to /admin, nobody else to /login.
 *    Only cookie PRESENCE is checked here (cookies are opaque, httpOnly tokens); the API validates the session on every call and
 *    the portals' AuthGate re-checks it — this just avoids rendering the wrong area at all.
 */
export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  // Optional (ENFORCE_CANONICAL_HOST=true): send visitors on any other host (e.g. the old *.railway.app address or the www/non-www twin) to the
  // address in PUBLIC_WEB_URL with a permanent redirect, so search engines only ever see one version of each page.
  if (process.env.ENFORCE_CANONICAL_HOST === 'true' && process.env.PUBLIC_WEB_URL && (req.method === 'GET' || req.method === 'HEAD')) {
    try {
      const canon = new URL(process.env.PUBLIC_WEB_URL); const got = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(',')[0].trim();
      if (got && got !== canon.host && !got.startsWith('localhost') && !got.endsWith('.railway.internal')) { const to = req.nextUrl.clone(); to.protocol = canon.protocol; to.host = canon.host; to.port = ''; return NextResponse.redirect(to, 308); }
    } catch { /* invalid PUBLIC_WEB_URL: skip */ }
  }
  const hasCookie = (suffix: string) => req.cookies.getAll().some((c) => c.name.endsWith(suffix));
const hasCustomer = hasCookie('cust_sid');
const hasStaff = hasCookie('staff_sid');
  const redirect = (to: string, withNext = false) => {
    const url = req.nextUrl.clone();
    url.pathname = to; url.search = '';
    if (withNext) url.searchParams.set('next', path + req.nextUrl.search);
    return NextResponse.redirect(url);
  };
  if (inArea(path, '/admin') && !hasStaff) return hasCustomer ? redirect('/portal/dashboard') : redirect('/login', true);
  if (inArea(path, '/portal') && !hasCustomer) return hasStaff ? redirect('/admin') : redirect('/login', true);

  // The demo bank pages are static files shown in an iframe on our own pages. They use inline scripts, so they cannot take the
  // per-request nonce; they get their own policy: framed by this site only, and no network requests.
  if (path.startsWith('/open-banking/countries/')) {
    const bank = NextResponse.next();
    // connect-src 'self' lets the router fetch a bank's page from banks-src/ and lets
    // autosave.js post to our own /api/v1/autosave — both same-origin; everywhere else is blocked.
    bank.headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'");
    return bank;
  }

  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== 'production';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    "connect-src 'self' ws: wss:",
    "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
    dev ? '' : 'upgrade-insecure-requests',
  ].filter(Boolean).join('; ');
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('Content-Security-Policy', csp);
  return res;
}
export const config = { matcher: [{ source: '/((?!api|ws|_next/static|_next/image|favicon.ico).*)', missing: [{ type: 'header', key: 'next-router-prefetch' }] }] };