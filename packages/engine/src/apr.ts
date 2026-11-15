import { Frequency, PERIODS_PER_YEAR, addPeriods, daysBetween } from './dates';
import { ScheduleResult } from './schedule';

/** Positive = money received by borrower; negative = money paid by borrower. */
export interface DatedCashflow {
  date: string;
  amountMinor: number;
}

/**
 * EU_ANNEX_I: Directive 2008/48/EC (and UK, CA, AU/NZ comparison-style) — effective annual rate, year = 365 days,
 *             equation of equivalence on actual dates.
 * US_REG_Z:   Regulation Z actuarial method — periodic rate on unit-periods × periods per year.
 * IMPORTANT: this is a reference implementation. Each jurisdiction's legally mandated APR/APRC definition,
 * included charges and rounding/display rules must be reviewed by compliance before a number is shown to customers.
 */
export type AprConvention = 'EU_ANNEX_I' | 'US_REG_Z';

function solve(f: (x: number) => number, lo: number, hi: number): number {
  let flo = f(lo);
  let fhi = f(hi);
  let guard = 0;
  while (flo * fhi > 0 && guard++ < 60) {
    hi *= 2;
    fhi = f(hi);
  }
  if (flo * fhi > 0) throw new Error('APR solver failed to bracket a root');
  for (let i = 0; i < 300; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (Math.abs(fm) < 1e-9) return mid;
    if (flo * fm < 0) {
      hi = mid;
      fhi = fm;
    } else {
      lo = mid;
      flo = fm;
    }
  }
  return (lo + hi) / 2;
}

/** Fractional unit-periods between start and date under a payment frequency (Reg Z "unit period" method). */
export function unitPeriods(start: string, date: string, freq: Frequency): number {
  if (date <= start) return 0;
  let n = 0;
  while (addPeriods(start, freq, n + 1) <= date) n++;
  const a = addPeriods(start, freq, n);
  const b = addPeriods(start, freq, n + 1);
  const frac = a === date ? 0 : daysBetween(a, date) / daysBetween(a, b);
  return n + frac;
}

export function computeApr(flows: DatedCashflow[], convention: AprConvention, frequency: Frequency = 'MONTHLY'): { aprPct: number } {
  if (flows.length < 2) throw new Error('Need at least two cashflows');
  const sorted = [...flows].sort((a, b) => a.date.localeCompare(b.date));
  const t0 = sorted[0].date;
  if (convention === 'EU_ANNEX_I') {
    const npv = (x: number) => sorted.reduce((s, c) => s + c.amountMinor / Math.pow(1 + x, daysBetween(t0, c.date) / 365), 0);
    const x = solve(npv, -0.9, 1);
    return { aprPct: x * 100 };
  }
  const ts = sorted.map((c) => unitPeriods(t0, c.date, frequency));
  const npv = (i: number) => sorted.reduce((s, c, k) => s + c.amountMinor / Math.pow(1 + i, ts[k]), 0);
  const i = solve(npv, -0.5, 0.5);
  return { aprPct: i * PERIODS_PER_YEAR[frequency] * 100 };
}

export function buildAprCashflows(
  schedule: ScheduleResult,
  principalMinor: number,
  startDate: string,
  upfrontChargesMinor = 0,
): DatedCashflow[] {
  const flows: DatedCashflow[] = [{ date: startDate, amountMinor: principalMinor }];
  if (upfrontChargesMinor) flows.push({ date: startDate, amountMinor: -upfrontChargesMinor });
  for (const i of schedule.installments) flows.push({ date: i.dueDate, amountMinor: -i.totalMinor });
  return flows;
}

export function roundApr(aprPct: number, convention: AprConvention): number {
  // Display precision is jurisdictional; EU/UK commonly 1dp, US Reg Z 2dp. Compliance config should override.
  const dp = convention === 'US_REG_Z' ? 2 : 1;
  return Number(aprPct.toFixed(dp));
}
