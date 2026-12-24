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
    ip: string | null;
    isPrivate: boolean;
    source: 'maxmind' | 'edge-headers' | 'none';
    country: string | null;
    region: string | null;
    regionCode: string | null;
    city: string | null;
    postalCode: string | null;
    latitude: number | null;
    longitude: number | null;
    accuracyRadiusKm: number | null;
    timezone: string | null;
    asn: number | null;
    org: string | null;
}
export declare const isPrivateIp: (ip: string | null) => boolean;
export declare function clientIp(req: Request): string | null;
export declare function geoFor(req: Request, ip: string | null): GeoInfo;
/** What gets stored with a session / login event: IP location plus what the browser itself reported. */
export declare function geoJson(meta: {
    geo?: GeoInfo | null;
    clientTimezone?: string | null;
    clientLanguage?: string | null;
}): any;
