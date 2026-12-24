"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.isPrivateIp = void 0;
exports.clientIp = clientIp;
exports.geoFor = geoFor;
exports.geoJson = geoJson;
const fs = __importStar(require("fs"));
const net = __importStar(require("net"));
const clean = (ip) => (ip ? ip.replace(/^::ffff:/i, '').trim() : null);
const PRIVATE = /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|fc|fd|fe80)/i;
const isPrivateIp = (ip) => !ip || !net.isIP(ip) || PRIVATE.test(ip);
exports.isPrivateIp = isPrivateIp;
function clientIp(req) {
    if (process.env.TRUST_CLOUDFLARE === 'true') {
        const cf = clean(req.headers['cf-connecting-ip']);
        if (cf && net.isIP(cf))
            return cf;
    }
    return clean(req.ip);
}
let city = null;
let asn = null;
let loaded = false;
function load() {
    if (loaded)
        return;
    loaded = true;
    try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { Reader } = require('maxmind');
        if (process.env.GEOIP_CITY_DB && fs.existsSync(process.env.GEOIP_CITY_DB))
            city = new Reader(fs.readFileSync(process.env.GEOIP_CITY_DB));
        if (process.env.GEOIP_ASN_DB && fs.existsSync(process.env.GEOIP_ASN_DB))
            asn = new Reader(fs.readFileSync(process.env.GEOIP_ASN_DB));
    }
    catch { /* maxmind not installed or database missing: fall back to edge headers */ }
}
const h = (req, k) => { const v = req.headers[k]; return (Array.isArray(v) ? v[0] : v); };
const num = (v) => { const n = Number(v); return v !== undefined && v !== '' && Number.isFinite(n) ? n : null; };
function geoFor(req, ip) {
    load();
    const base = { ip, isPrivate: (0, exports.isPrivateIp)(ip), source: 'none', country: null, region: null, regionCode: null, city: null, postalCode: null, latitude: null, longitude: null, accuracyRadiusKm: null, timezone: null, asn: null, org: null };
    if (ip && !base.isPrivate && city) {
        try {
            const r = city.get(ip);
            if (r) {
                base.source = 'maxmind';
                base.country = r.country?.iso_code ?? r.registered_country?.iso_code ?? null;
                base.region = r.subdivisions?.[0]?.names?.en ?? null;
                base.regionCode = r.subdivisions?.[0]?.iso_code ?? null;
                base.city = r.city?.names?.en ?? null;
                base.postalCode = r.postal?.code ?? null;
                base.latitude = r.location?.latitude ?? null;
                base.longitude = r.location?.longitude ?? null;
                base.accuracyRadiusKm = r.location?.accuracy_radius ?? null;
                base.timezone = r.location?.time_zone ?? null;
            }
            const a = asn?.get(ip);
            if (a) {
                base.asn = a.autonomous_system_number ?? null;
                base.org = a.autonomous_system_organization ?? null;
            }
        }
        catch { /* ignore lookup errors */ }
    }
    if (!base.country) { // edge headers
        const c = (h(req, 'cf-ipcountry') ?? h(req, 'x-vercel-ip-country') ?? h(req, 'x-geo-country'))?.toUpperCase();
        if (c && c !== 'XX' && c !== 'T1') {
            base.source = 'edge-headers';
            base.country = c;
            base.regionCode = h(req, 'cf-region-code') ?? h(req, 'x-vercel-ip-country-region') ?? null;
            base.region = h(req, 'cf-region') ?? null;
            const rawCity = h(req, 'cf-ipcity') ?? h(req, 'x-vercel-ip-city');
            base.city = rawCity ? decodeURIComponent(rawCity) : null;
            base.latitude = num(h(req, 'cf-iplatitude') ?? h(req, 'x-vercel-ip-latitude'));
            base.longitude = num(h(req, 'cf-iplongitude') ?? h(req, 'x-vercel-ip-longitude'));
            base.timezone = h(req, 'cf-timezone') ?? h(req, 'x-vercel-ip-timezone') ?? null;
            base.postalCode = h(req, 'cf-postal-code') ?? null;
        }
    }
    return base;
}
/** What gets stored with a session / login event: IP location plus what the browser itself reported. */
function geoJson(meta) {
    const g = meta.geo ?? null;
    return {
        ...(g ?? {}), clientTimezone: meta.clientTimezone ?? null, clientLanguage: meta.clientLanguage ?? null,
        timezoneMismatch: !!(g?.timezone && meta.clientTimezone && g.timezone !== meta.clientTimezone),
    };
}
//# sourceMappingURL=geo.js.map