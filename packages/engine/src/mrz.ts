/** ICAO 9303 machine-readable-zone parsing and check-digit validation (TD3 passports, TD1 ID cards). */
const W = [7, 3, 1];
function val(c: string): number {
  if (c === '<') return 0;
  if (c >= '0' && c <= '9') return c.charCodeAt(0) - 48;
  if (c >= 'A' && c <= 'Z') return c.charCodeAt(0) - 55;
  return NaN;
}
export function mrzCheckDigit(s: string): number {
  let sum = 0;
  for (let i = 0; i < s.length; i++) sum += val(s[i]) * W[i % 3];
  return sum % 10;
}
const ok = (field: string, digit: string) => digit !== '<' && mrzCheckDigit(field) === Number(digit);

function yymmdd(s: string, kind: 'dob' | 'expiry', nowYear: number): string | null {
  if (!/^\d{6}$/.test(s)) return null;
  const yy = Number(s.slice(0, 2));
  const century = kind === 'expiry' ? 2000 : 2000 + yy > nowYear ? 1900 : 2000;
  const y = century + yy;
  const iso = `${y}-${s.slice(2, 4)}-${s.slice(4, 6)}`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}
function names(f: string) {
  const [sur, giv = ''] = f.split('<<');
  return { surname: sur.replace(/</g, ' ').trim(), givenNames: giv.replace(/</g, ' ').trim() };
}

export interface MrzResult {
  format: 'TD3' | 'TD1';
  documentCode: string;
  issuingState: string;
  surname: string;
  givenNames: string;
  documentNumber: string;
  nationality: string;
  dateOfBirth: string | null;
  sex: string;
  expiryDate: string | null;
  checks: { documentNumber: boolean; dateOfBirth: boolean; expiry: boolean; composite: boolean };
  valid: boolean;
}

export function parseMrz(lines: string[], nowYear = new Date().getUTCFullYear()): MrzResult | null {
  const L = lines.map((l) => l.replace(/\s/g, '').toUpperCase());
  if (L.length === 2 && L.every((l) => l.length === 44)) {
    const [l1, l2] = L;
    const checks = {
      documentNumber: ok(l2.slice(0, 9), l2[9]),
      dateOfBirth: ok(l2.slice(13, 19), l2[19]),
      expiry: ok(l2.slice(21, 27), l2[27]),
      composite: ok(l2.slice(0, 10) + l2.slice(13, 20) + l2.slice(21, 43), l2[43]),
    };
    const n = names(l1.slice(5));
    return {
      format: 'TD3', documentCode: l1.slice(0, 2).replace(/</g, ''), issuingState: l1.slice(2, 5), ...n,
      documentNumber: l2.slice(0, 9).replace(/</g, ''), nationality: l2.slice(10, 13), dateOfBirth: yymmdd(l2.slice(13, 19), 'dob', nowYear),
      sex: l2[20], expiryDate: yymmdd(l2.slice(21, 27), 'expiry', nowYear), checks, valid: Object.values(checks).every(Boolean),
    };
  }
  if (L.length === 3 && L.every((l) => l.length === 30)) {
    const [l1, l2, l3] = L;
    const checks = {
      documentNumber: ok(l1.slice(5, 14), l1[14]),
      dateOfBirth: ok(l2.slice(0, 6), l2[6]),
      expiry: ok(l2.slice(8, 14), l2[14]),
      composite: ok(l1.slice(5, 30) + l2.slice(0, 7) + l2.slice(8, 15) + l2.slice(18, 29), l2[29]),
    };
    const n = names(l3);
    return {
      format: 'TD1', documentCode: l1.slice(0, 2).replace(/</g, ''), issuingState: l1.slice(2, 5), ...n,
      documentNumber: l1.slice(5, 14).replace(/</g, ''), nationality: l2.slice(15, 18), dateOfBirth: yymmdd(l2.slice(0, 6), 'dob', nowYear),
      sex: l2[7], expiryDate: yymmdd(l2.slice(8, 14), 'expiry', nowYear), checks, valid: Object.values(checks).every(Boolean),
    };
  }
  return null;
}
