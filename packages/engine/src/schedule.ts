import {
  DayCount,
  Frequency,
  PERIODS_PER_YEAR,
  addPeriods,
  daysBetween,
  parseISO,
  yearFraction,
} from './dates';
import { RoundingMode, roundMinor, splitEvenly, sum } from './money';

export type InterestMethod =
  | 'ANNUITY' // equal instalments, periodic rate = annual / periods-per-year (EU/UK style). Supports interest-only periods + balloon.
  | 'ANNUITY_ACTUAL_DAYS' // equal instalments, interest by actual days (simple-interest style loans)
  | 'EQUAL_PRINCIPAL' // declining instalments
  | 'FLAT_RATE' // interest on original principal for the full term (lawful only in some markets)
  | 'BULLET'; // single repayment at maturity

export interface ScheduleInput {
  principalMinor: number;
  currency: string;
  annualRatePct: number;
  termPeriods: number;
  frequency: Frequency;
  /** Interest start / drawdown date */
  startDate: string;
  firstDueDate?: string;
  method: InterestMethod;
  dayCount?: DayCount;
  rounding?: RoundingMode;
  interestOnlyPeriods?: number;
  balloonMinor?: number;
  recurringFeeMinor?: number;
  /** Used when re-amortising after a rate reset / restructure so numbering continues */
  numberOffset?: number;
  anchorDay?: number;
}

export interface Installment {
  number: number;
  dueDate: string;
  openingPrincipalMinor: number;
  principalMinor: number;
  interestMinor: number;
  feeMinor: number;
  totalMinor: number;
  closingPrincipalMinor: number;
  /** days since previous due date (or start date for the first instalment) */
  days: number;
}

export interface ScheduleResult {
  installments: Installment[];
  regularInstallmentMinor: number;
  totalPrincipalMinor: number;
  totalInterestMinor: number;
  totalFeesMinor: number;
  totalPayableMinor: number;
  maturityDate: string;
}

function validate(i: ScheduleInput) {
  if (!Number.isInteger(i.principalMinor) || i.principalMinor <= 0) throw new Error('principalMinor must be a positive integer');
  if (!Number.isInteger(i.termPeriods) || i.termPeriods < 1) throw new Error('termPeriods must be a positive integer');
  if (!(i.annualRatePct >= 0 && i.annualRatePct <= 1000)) throw new Error('annualRatePct out of range');
  const balloon = i.balloonMinor ?? 0;
  if (balloon < 0 || balloon >= i.principalMinor) throw new Error('balloonMinor must be >=0 and < principal');
  const io = i.interestOnlyPeriods ?? 0;
  if (io < 0 || io > i.termPeriods) throw new Error('interestOnlyPeriods out of range');
  parseISO(i.startDate);
}

export function generateSchedule(input: ScheduleInput): ScheduleResult {
  validate(input);
  const mode = input.rounding ?? 'HALF_UP';
  const dc = input.dayCount ?? 'ACT_365';
  const ppy = PERIODS_PER_YEAR[input.frequency];
  const n = input.termPeriods;
  const P = input.principalMinor;
  const annual = input.annualRatePct / 100;
  const r = annual / ppy;
  const fee = input.recurringFeeMinor ?? 0;
  const balloon = input.balloonMinor ?? 0;
  const offset = input.numberOffset ?? 0;

  if (input.method === 'BULLET') {
    const due = input.firstDueDate && n === 1 ? input.firstDueDate : addPeriods(input.startDate, input.frequency, n, input.anchorDay);
    const interest = roundMinor(P * annual * yearFraction(input.startDate, due, dc), mode);
    const total = P + interest + fee;
    return finalise([
        {
          number: offset + 1,
          dueDate: due,
          openingPrincipalMinor: P,
          principalMinor: P,
          interestMinor: interest,
          feeMinor: fee,
          totalMinor: total,
          closingPrincipalMinor: 0,
          days: daysBetween(input.startDate, due),
        },
      ]);
  }

  const regularFirst = addPeriods(input.startDate, input.frequency, 1, input.anchorDay);
  const firstDue = input.firstDueDate ?? regularFirst;
  const anchor = input.anchorDay ?? parseISO(firstDue).getUTCDate();
  const dueDates = Array.from({ length: n }, (_, k) => (k === 0 ? firstDue : addPeriods(firstDue, input.frequency, k, anchor)));

  // Odd first period interest adjustment for periodic-rate methods (positive = longer first period)
  const oddInterest =
    input.method === 'ANNUITY' || input.method === 'EQUAL_PRINCIPAL'
      ? roundMinor(P * annual * (daysBetween(regularFirst, firstDue) / 365), mode)
      : 0;

  const rows: Installment[] = [];
  let bal = P;
  const push = (k: number, principal: number, interest: number) => {
    const prev = k === 0 ? input.startDate : dueDates[k - 1];
    rows.push({
      number: offset + k + 1,
      dueDate: dueDates[k],
      openingPrincipalMinor: bal,
      principalMinor: principal,
      interestMinor: interest,
      feeMinor: fee,
      totalMinor: principal + interest + fee,
      closingPrincipalMinor: bal - principal,
      days: daysBetween(prev, dueDates[k]),
    });
    bal -= principal;
  };

  switch (input.method) {
    case 'ANNUITY': {
      const io = input.interestOnlyPeriods ?? 0;
      const m = n - io;
      let pmt = 0;
      if (m > 0) {
        if (r === 0) pmt = roundMinor((P - balloon) / m, mode);
        else {
          const v = Math.pow(1 + r, -m);
          pmt = roundMinor(((P - balloon * v) * r) / (1 - v), mode);
        }
      }
      for (let k = 0; k < n; k++) {
        const regularInterest = roundMinor(bal * r, mode);
        const interest = regularInterest + (k === 0 ? oddInterest : 0);
        if (k === n - 1) push(k, bal, interest);
        else if (k < io) push(k, 0, interest);
        else push(k, Math.min(Math.max(pmt - regularInterest, 0), bal), interest);
      }
      break;
    }
    case 'ANNUITY_ACTUAL_DAYS': {
      if ((input.interestOnlyPeriods ?? 0) > 0) throw new Error('ANNUITY_ACTUAL_DAYS does not support interestOnlyPeriods');
      const yfs = dueDates.map((d, k) => yearFraction(k === 0 ? input.startDate : dueDates[k - 1], d, dc));
      const finalBalance = (pmt: number) => {
        let b = P;
        for (let k = 0; k < n; k++) b = b + b * annual * yfs[k] - pmt;
        return b - balloon;
      };
      let lo = 0;
      let hi = P * (1 + annual * Math.max(1, sum(yfs))) + 1;
      for (let it = 0; it < 200; it++) {
        const mid = (lo + hi) / 2;
        if (finalBalance(mid) > 0) lo = mid;
        else hi = mid;
      }
      const pmt = roundMinor((lo + hi) / 2, mode);
      for (let k = 0; k < n; k++) {
        const interest = roundMinor(bal * annual * yfs[k], mode);
        push(k, k === n - 1 ? bal : Math.min(Math.max(pmt - interest, 0), bal), interest);
      }
      break;
    }
    case 'EQUAL_PRINCIPAL': {
      const parts = splitEvenly(P - balloon, n);
      for (let k = 0; k < n; k++) {
        const interest = roundMinor(bal * r, mode) + (k === 0 ? oddInterest : 0);
        push(k, k === n - 1 ? bal : parts[k], interest);
      }
      break;
    }
    case 'FLAT_RATE': {
      const totalInterest = roundMinor(P * annual * (n / ppy), mode);
      const ip = splitEvenly(totalInterest, n);
      const pp = splitEvenly(P, n);
      for (let k = 0; k < n; k++) push(k, pp[k], ip[k]);
      break;
    }
    default:
      throw new Error(`Unsupported interest method ${String(input.method)}`);
  }
  return finalise(rows);
}

function finalise(rows: Installment[]): ScheduleResult {
  const totalPrincipalMinor = sum(rows.map((x) => x.principalMinor));
  const totalInterestMinor = sum(rows.map((x) => x.interestMinor));
  const totalFeesMinor = sum(rows.map((x) => x.feeMinor));
  return {
    installments: rows,
    regularInstallmentMinor: rows[Math.min(1, rows.length - 1)].totalMinor,
    totalPrincipalMinor,
    totalInterestMinor,
    totalFeesMinor,
    totalPayableMinor: totalPrincipalMinor + totalInterestMinor + totalFeesMinor,
    maturityDate: rows[rows.length - 1].dueDate,
  };
}

/** Re-amortise the remainder of a schedule after a variable-rate reset or a restructure. */
export function reamortizeFrom(
  base: ScheduleInput,
  existing: Installment[],
  afterInstallmentNumber: number,
  change: { newAnnualRatePct?: number; newRemainingPeriods?: number; newFrequency?: Frequency; extraPrincipalMinor?: number },
): ScheduleResult {
  const paid = existing.filter((x) => x.number <= afterInstallmentNumber);
  const last = paid[paid.length - 1];
  const opening = (last ? last.closingPrincipalMinor : base.principalMinor) - (change.extraPrincipalMinor ?? 0);
  if (opening <= 0) throw new Error('Nothing left to amortise');
  const remaining = change.newRemainingPeriods ?? existing.filter((x) => x.number > afterInstallmentNumber).length;
  const freq = change.newFrequency ?? base.frequency;
  const startDate = last ? last.dueDate : base.startDate;
  const tail = generateSchedule({
    ...base,
    principalMinor: opening,
    annualRatePct: change.newAnnualRatePct ?? base.annualRatePct,
    termPeriods: remaining,
    frequency: freq,
    startDate,
    firstDueDate: undefined,
    numberOffset: afterInstallmentNumber,
    interestOnlyPeriods: 0,
    balloonMinor: Math.min(base.balloonMinor ?? 0, Math.max(opening - 1, 0)),
    anchorDay: base.anchorDay ?? (last ? parseISO(last.dueDate).getUTCDate() : undefined),
  });
  const all = [...paid, ...tail.installments];
  return finalise(all);
}
