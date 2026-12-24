/**
 * Country-specific identifier validation. FORMAT/CHECKSUM validation only — this proves an identifier is
 * well-formed, NOT that it belongs to the applicant. Authoritative verification needs an authoritative source.
 */
export type IdentifierValidatorKey =
  | 'US_SSN' | 'US_ITIN' | 'CA_SIN' | 'GB_NINO' | 'DE_STEUER_ID' | 'FR_SPI' | 'NL_BSN' | 'BE_RRN' | 'SE_PERSONNUMMER' | 'DK_CPR'
  | 'FI_HETU' | 'ES_DNI_NIE' | 'IT_CF' | 'PT_NIF' | 'AU_TFN' | 'NZ_IRD' | 'CH_AHV' | 'NO_FNR' | 'IE_PPSN' | 'LU_NIN' | 'SG_NRIC' | 'PASSPORT_GENERIC' | 'GENERIC_ALNUM';

export interface IdentifierCheck {
  valid: boolean;
  normalized: string;
  checksumVerified: boolean;
  reason?: string;
}

const digits = (s: string) => /^\d+$/.test(s);
function luhn(s: string): boolean {
  let sum = 0;
  let dbl = false;
  for (let i = s.length - 1; i >= 0; i--) {
    let d = s.charCodeAt(i) - 48;
    if (dbl) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}
const validDate = (y: number, m: number, d: number) => { const dt = new Date(Date.UTC(y, m - 1, d)); return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d; };

export function normalizeIdentifier(raw: string): string {
  return raw.replace(/[\s.\-/]/g, '').toUpperCase();
}

type V = (n: string) => { ok: boolean; checksum: boolean; reason?: string };
const fmt = (ok: boolean, reason?: string) => ({ ok, checksum: false, reason: ok ? undefined : reason });
const chk = (ok: boolean, reason = 'Checksum failed') => ({ ok, checksum: true, reason: ok ? undefined : reason });

const VALIDATORS: Record<IdentifierValidatorKey, V> = {
  US_SSN: (n) => fmt(/^(?!000|666|9\d\d)\d{3}(?!00)\d{2}(?!0000)\d{4}$/.test(n), 'Not a valid SSN format'),
  US_ITIN: (n) => fmt(/^9\d{2}(5\d|6[0-5]|7\d|8[0-8]|9[0-2]|9[4-9])\d{4}$/.test(n), 'Not a valid ITIN format'),
  CA_SIN: (n) => (digits(n) && n.length === 9 && !'08'.includes(n[0]) ? chk(luhn(n)) : fmt(false, 'Not a valid SIN')),
  GB_NINO: (n) => fmt(/^(?!BG|GB|KN|NK|NT|TN|ZZ)[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z]\d{6}[A-D]$/.test(n), 'Not a valid National Insurance number'),
  DE_STEUER_ID: (n) => {
    if (!/^[1-9]\d{10}$/.test(n)) return fmt(false, 'Tax ID must be 11 digits and not start with 0');
    let product = 10;
    for (let i = 0; i < 10; i++) {
      let sum = (Number(n[i]) + product) % 10;
      if (sum === 0) sum = 10;
      product = (2 * sum) % 11;
    }
    let check = 11 - product;
    if (check === 10) check = 0;
    return chk(check === Number(n[10]));
  },
  FR_SPI: (n) => fmt(/^[0-3]\d{12}$/.test(n), 'Numéro fiscal must be 13 digits'),
  NL_BSN: (n) => {
    const s = n.length === 8 ? '0' + n : n;
    if (!digits(s) || s.length !== 9) return fmt(false, 'BSN must be 8 or 9 digits');
    let sum = 0;
    for (let i = 0; i < 8; i++) sum += (9 - i) * Number(s[i]);
    sum -= Number(s[8]);
    return chk(s !== '000000000' && sum % 11 === 0, 'BSN failed 11-proof');
  },
  BE_RRN: (n) => {
    if (!/^\d{11}$/.test(n)) return fmt(false, 'Must be 11 digits');
    const base = Number(n.slice(0, 9));
    const check = Number(n.slice(9));
    return chk(97 - (base % 97) === check || 97 - ((2_000_000_000 + base) % 97) === check);
  },
  SE_PERSONNUMMER: (n) => {
    const s = n.length === 12 ? n.slice(2) : n;
    if (!/^\d{10}$/.test(s)) return fmt(false, 'Must be 10 or 12 digits');
    return chk(luhn(s));
  },
  DK_CPR: (n) => {
    if (!/^\d{10}$/.test(n)) return fmt(false, 'CPR must be 10 digits');
    const d = Number(n.slice(0, 2)); const m = Number(n.slice(2, 4)); const y = Number(n.slice(4, 6));
    return fmt(validDate(1900 + y, m, d) || validDate(2000 + y, m, d), 'CPR does not contain a valid birth date');
  },
  FI_HETU: (n) => {
    const m = /^(\d{2})(\d{2})(\d{2})([+A-FU-Y]?)(\d{3})([0-9A-Y])$/.exec(n);
    if (!m) return fmt(false, 'Not a valid Finnish personal identity code');
    const remainder = Number(m[1] + m[2] + m[3] + m[5]) % 31;
    return chk('0123456789ABCDEFHJKLMNPRSTUVWXY'[remainder] === m[6]);
  },
  ES_DNI_NIE: (n) => {
    const letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
    let m = /^(\d{8})([A-Z])$/.exec(n);
    if (m) return chk(letters[Number(m[1]) % 23] === m[2]);
    m = /^([XYZ])(\d{7})([A-Z])$/.exec(n);
    if (m) return chk(letters[Number('XYZ'.indexOf(m[1]) + m[2]) % 23] === m[3]);
    return fmt(false, 'Not a valid DNI/NIE');
  },
  IT_CF: (n) => {
    if (!/^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPR-T][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(n)) return fmt(false, 'Not a valid codice fiscale');
    const odd: Record<string, number> = { '0': 1, '1': 0, '2': 5, '3': 7, '4': 9, '5': 13, '6': 15, '7': 17, '8': 19, '9': 21, A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21, K: 2, L: 4, M: 18, N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23 };
    let sum = 0;
    for (let i = 0; i < 15; i++) {
      const c = n[i];
      sum += i % 2 === 0 ? odd[c] : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 65;
    }
    return chk(String.fromCharCode(65 + (sum % 26)) === n[15]);
  },
  PT_NIF: (n) => {
    if (!/^[1-9]\d{8}$/.test(n)) return fmt(false, 'NIF must be 9 digits');
    let sum = 0;
    for (let i = 0; i < 8; i++) sum += Number(n[i]) * (9 - i);
    let c = 11 - (sum % 11);
    if (c >= 10) c = 0;
    return chk(c === Number(n[8]));
  },
  AU_TFN: (n) => {
    if (!/^\d{8,9}$/.test(n)) return fmt(false, 'TFN must be 8 or 9 digits');
    const w = n.length === 9 ? [1, 4, 3, 7, 5, 8, 6, 9, 10] : [10, 7, 8, 4, 6, 3, 5, 1];
    return chk(n.split('').reduce((a, c, i) => a + Number(c) * w[i], 0) % 11 === 0);
  },
  NZ_IRD: (n) => {
    if (!/^\d{8,9}$/.test(n)) return fmt(false, 'IRD number must be 8 or 9 digits');
    const s = n.padStart(9, '0');
    const num = Number(s);
    if (num < 10_000_000 || num > 150_000_000) return fmt(false, 'IRD number outside valid range');
    const calc = (w: number[]) => {
      const rem = w.reduce((a, x, i) => a + x * Number(s[i]), 0) % 11;
      return rem === 0 ? 0 : 11 - rem;
    };
    let c = calc([3, 2, 7, 6, 5, 4, 3, 2]);
    if (c === 10) c = calc([7, 4, 3, 2, 5, 2, 7, 6]);
    return chk(c !== 10 && c === Number(s[8]));
  },
  CH_AHV: (n) => {
    if (!/^756\d{10}$/.test(n)) return fmt(false, 'AHV number must be 13 digits starting 756');
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(n[i]) * (i % 2 === 0 ? 1 : 3);
    return chk((10 - (sum % 10)) % 10 === Number(n[12]));
  },
  NO_FNR: (n) => {
    if (!/^\d{11}$/.test(n)) return fmt(false, 'Must be 11 digits');
    const d = n.split('').map(Number);
    const k1 = (11 - (([3, 7, 6, 1, 8, 9, 4, 5, 2].reduce((a, w, i) => a + w * d[i], 0)) % 11)) % 11;
    const k2 = (11 - (([5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((a, w, i) => a + w * d[i], 0)) % 11)) % 11;
    return chk(k1 !== 10 && k2 !== 10 && k1 === d[9] && k2 === d[10]);
  },
  IE_PPSN: (n) => fmt(/^\d{7}[A-W][A-IW]?$/.test(n), 'Not a valid PPS number'),
  LU_NIN: (n) => fmt(/^\d{13}$/.test(n), 'Must be 13 digits'),
  SG_NRIC: (n) => fmt(/^[STFGM]\d{7}[A-Z]$/.test(n), 'Not a valid NRIC/FIN'),
  PASSPORT_GENERIC: (n) => fmt(/^[A-Z0-9]{6,12}$/.test(n), 'Passport number must be 6-12 letters/digits'),
  GENERIC_ALNUM: (n) => fmt(/^[A-Z0-9]{4,24}$/.test(n), 'Identifier must be 4-24 letters/digits'),
};

export function validateIdentifier(validator: IdentifierValidatorKey, raw: string): IdentifierCheck {
  const normalized = normalizeIdentifier(raw);
  const r = VALIDATORS[validator](normalized);
  return { valid: r.ok, normalized, checksumVerified: r.ok && r.checksum, reason: r.reason };
}

/** Mask for admin/UI display, e.g. •••••4821. Never log or return the clear value elsewhere. */
export function maskIdentifier(normalized: string, visible = 4): string {
  const tail = normalized.slice(-visible);
  return '•'.repeat(Math.max(normalized.length - visible, 3)) + tail;
}
