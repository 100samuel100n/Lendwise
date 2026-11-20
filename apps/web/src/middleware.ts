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