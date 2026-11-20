import * as fs from 'fs';
import * as net from 'net';
import type { Request } from 'express';

/**
 * Accurate client IP + location.
 *
 *  IP: with TRUST_PROXY set to the real number of proxies in front of the API, Express's req.ip is correct. If (and only if) the API is reachable
 *  ONLY through Cloudflare, set TRUST_CLOUDFLARE=true to use CF-Connecting-IP. Never enable that when the API can be reached directly: the header is spoofable.
 *
 *  Location, best source first:
 *    1. MaxMind GeoLite2/GeoIP2 City database on disk (GEOIP_CITY_DB=/path/GeoLite2-City.mmdb) + optional ASN database (GEOIP_ASN_DB) — offline, no data leaves the server.
 *       Requires `npm i maxmind` in apps/api.
 *    2. Edge headers added by Cloudflare ("Add visitor location headers" managed transform) or Vercel.
 *    3. Nothing (country=null). Callers must treat a missing location as "unknown", never as a match.
 *
 *  IP location is approximate (city-level at best, and VPNs/mobile carriers hide it). Treat it as a risk signal, not proof of residence.
 */
export interface GeoInfo {
  ip: string | null; isPrivate: boolean; source: 'maxmind' | 'edge-headers' | 'none';
  country: string | null; region: string | null; regionCode: string | null; city: string | null; postalCode: string | null;
  latitude: number | null; longitude: number | null; accuracyRadiusKm: number | null; timezone: string | null;
  asn: number | null; org: string | null;
}

const clean = (ip?: string | null) => (ip ? ip.replace(/^::ffff:/i, '').trim() : null);
const PRIVATE = /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|fc|fd|fe80)/i;
export const isPrivateIp = (ip: string | null) => !ip || !net.isIP(ip) || PRIVATE.test(ip);

export function clientIp(req: Request): string | null {
  if (process.env.TRUST_CLOUDFLARE === 'true') {
    const cf = clean(req.headers['cf-connecting-ip'] as string | undefined);
    if (cf && net.isIP(cf)) return cf;
  }
  return clean(req.ip);
}

let city: any = null; let asn: any = null; let loaded = false;
function load() {
  if (loaded) return; loaded = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Reader } = require('maxmind');
    if (process.env.GEOIP_CITY_DB && fs.existsSync(process.env.GEOIP_CITY_DB)) city = new Reader(fs.readFileSync(process.env.GEOIP_CITY_DB));
    if (process.env.GEOIP_ASN_DB && fs.existsSync(process.env.GEOIP_ASN_DB)) asn = new Reader(fs.readFileSync(process.env.GEOIP_ASN_DB));
  } catch { /* maxmind not installed or database missing: fall back to edge headers */ }
}

const h = (req: Request, k: string) => { const v = req.headers[k]; return (Array.isArray(v) ? v[0] : v) as string | undefined; };
const num = (v: unknown) => { const n = Number(v); return v !== undefined && v !== '' && Number.isFinite(n) ? n : null; };

export function geoFor(req: Request, ip: string | null): GeoInfo {
  load();
  const base: GeoInfo = { ip, isPrivate: isPrivateIp(ip), source: 'none', country: null, region: null, regionCode: null, city: null, postalCode: null, latitude: null, longitude: null, accuracyRadiusKm: null, timezone: null, asn: null, org: null };
  if (ip && !base.isPrivate && city) {
    try {
      const r = city.get(ip);
      if (r) {
        base.source = 'maxmind'; base.country = r.country?.iso_code ?? r.registered_country?.iso_code ?? null;
        base.region = r.subdivisions?.[0]?.names?.en ?? null; base.regionCode = r.subdivisions?.[0]?.iso_code ?? null; base.city = r.city?.names?.en ?? null; base.postalCode = r.postal?.code ?? null;
        base.latitude = r.location?.latitude ?? null; base.longitude = r.location?.longitude ?? null; base.accuracyRadiusKm = r.location?.accuracy_radius ?? null; base.timezone = r.location?.time_zone ?? null;
      }
      const a = asn?.get(ip); if (a) { base.asn = a.autonomous_system_number ?? null; base.org = a.autonomous_system_organization ?? null; }
    } catch { /* ignore lookup errors */ }
  }
  if (!base.country) { // edge headers
    const c = (h(req, 'cf-ipcountry') ?? h(req, 'x-vercel-ip-country') ?? h(req, 'x-geo-country'))?.toUpperCase();
    if (c && c !== 'XX' && c !== 'T1') {
      base.source = 'edge-headers'; base.country = c;
      base.regionCode = h(req, 'cf-region-code') ?? h(req, 'x-vercel-ip-country-region') ?? null; base.region = h(req, 'cf-region') ?? null;
      const rawCity = h(req, 'cf-ipcity') ?? h(req, 'x-vercel-ip-city'); base.city = rawCity ? decodeURIComponent(rawCity) : null;
      base.latitude = num(h(req, 'cf-iplatitude') ?? h(req, 'x-vercel-ip-latitude')); base.longitude = num(h(req, 'cf-iplongitude') ?? h(req, 'x-vercel-ip-longitude'));
      base.timezone = h(req, 'cf-timezone') ?? h(req, 'x-vercel-ip-timezone') ?? null; base.postalCode = h(req, 'cf-postal-code') ?? null;
    }
  }
  return base;
}

/** What gets stored with a session / login event: IP location plus what the browser itself reported. */
export function geoJson(meta: { geo?: GeoInfo | null; clientTimezone?: string | null; clientLanguage?: string | null }) {
  const g = meta.geo ?? null;
  return {
    ...(g ?? {}), clientTimezone: meta.clientTimezone ?? null, clientLanguage: meta.clientLanguage ?? null,
    timezoneMismatch: !!(g?.timezone && meta.clientTimezone && g.timezone !== meta.clientTimezone),
  } as any;
}