import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
/** @type {import('next').NextConfig} */
const API_URL = process.env.API_URL || 'http://localhost:4000';
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  // trace from the monorepo root so the standalone server lands at apps/web/server.js (what the Dockerfile expects)
  experimental: { outputFileTracingRoot: path.join(here, '../../') },
  transpilePackages: ['@lending/ui', '@lending/api-client', '@lending/shared', '@lending/engine'],
  // ONE app, ONE url:  /  public site · /portal  customer portal · /admin  staff console · /api  proxied to the API.
  // The browser only talks to this origin, so session cookies stay first-party (SameSite=Strict + httpOnly).
  // API_URL is evaluated at BUILD time by Next.js — set it in the build environment.
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API_URL}/api/:path*` },
      { source: '/ws/:path*', destination: `${API_URL}/ws/:path*` },
    ];
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=()' },
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    ] },
    // the bank pages open in an iframe on this site (later entries override the DENY above)
    { source: '/open-banking/countries/:path*', headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }] },
    // private areas and the API are never indexed, even if a link to them leaks
    ...['/portal/:path*', '/admin/:path*', '/api/:path*'].map((source) => ({ source, headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] })),
    ];
  },
};
export default nextConfig;