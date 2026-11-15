/**
 * Money is ALWAYS handled as integer minor units (cents, pence, ...). Never floats at rest.
 * Floating point is only used transiently inside calculations and is rounded explicitly.
 */
export type RoundingMode = 'HALF_UP' | 'HALF_EVEN' | 'DOWN' | 'UP';

const ZERO_DECIMAL = new Set(['JPY', 'KRW', 'ISK', 'VND', 'CLP', 'PYG', 'UGX', 'XAF', 'XOF']);
const THREE_DECIMAL = new Set(['BHD', 'KWD', 'OMR', 'JOD', 'TND']);

export function currencyExponent(currency: string): number {
  const c = currency.toUpperCase();
  if (ZERO_DECIMAL.has(c)) return 0;
  if (THREE_DECIMAL.has(c)) return 3;
  return 2;
}

/** Round a (transient) float to an integer using the given mode. Guards against binary float artefacts. */
export function roundMinor(value: number, mode: RoundingMode = 'HALF_UP'): number {
  if (!Number.isFinite(value)) throw new Error('roundMinor: non-finite value');
  const v = Number(value.toPrecision(15));
  const sign = v < 0 ? -1 : 1;
  const a = Math.abs(v);
  const floor = Math.floor(a);
  const diff = a - floor;
  let r: number;
  switch (mode) {
    case 'DOWN':
      r = floor;
      break;
    case 'UP':
      r = diff > 1e-9 ? floor + 1 : floor;
      break;
    case 'HALF_EVEN':
      if (Math.abs(diff - 0.5) < 1e-9) r = floor % 2 === 0 ? floor : floor + 1;
      else r = diff > 0.5 ? floor + 1 : floor;
      break;
    default:
      r = diff >= 0.5 - 1e-9 ? floor + 1 : floor;
  }
  return sign * r;
}

export function toMinor(amount: number | string, currency: string, mode: RoundingMode = 'HALF_UP'): number {
  const n = typeof amount === 'string' ? Number(amount) : amount;
  return roundMinor(n * 10 ** currencyExponent(currency), mode);
}

export function fromMinor(minor: number, currency: string): number {
  return minor / 10 ** currencyExponent(currency);
}

export function formatMoney(minor: number, currency: string, locale = 'en'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(fromMinor(minor, currency));
}

/** Split `total` across `n` buckets as evenly as possible, remainder distributed to the first buckets. */
export function splitEvenly(total: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.trunc(total / n);
  let rem = total - base * n;
  return Array.from({ length: n }, () => {
    if (rem > 0) {
      rem -= 1;
      return base + 1;
    }
    return base;
  });
}

export function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}
