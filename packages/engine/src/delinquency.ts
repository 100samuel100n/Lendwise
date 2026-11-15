import { daysBetween } from './dates';

export type LoanStatus =
  | 'CURRENT' | 'DUE_SOON' | 'PAST_DUE' | 'DELINQUENT' | 'RESTRUCTURED' | 'FORBEARANCE'
  | 'DEFAULT' | 'LEGAL_REVIEW' | 'CHARGED_OFF' | 'RECOVERED' | 'CLOSED';

export interface DelinquencyPolicy {
  dueSoonDays: number;
  pastDueFromDays: number; // typically 1
  delinquentFromDays: number;
  defaultFromDays: number; // must match the contractual/legal default definition for the jurisdiction
  legalReviewFromDays?: number;
  chargeOffFromDays?: number;
}

export interface Arrears {
  number: number;
  dueDate: string;
  unpaidMinor: number;
}

export function daysPastDue(arrears: Arrears[], asOf: string): number {
  const overdue = arrears.filter((a) => a.unpaidMinor > 0 && a.dueDate < asOf);
  if (overdue.length === 0) return 0;
  const oldest = overdue.map((a) => a.dueDate).sort()[0];
  return daysBetween(oldest, asOf);
}

export function nextDue(arrears: Arrears[], asOf: string): Arrears | undefined {
  return arrears.filter((a) => a.unpaidMinor > 0 && a.dueDate >= asOf).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
}

export interface StatusFlags {
  forbearanceActive?: boolean;
  restructuredActive?: boolean;
  legalReferral?: boolean;
  chargedOff?: boolean;
  fullyPaid?: boolean;
  recoveredAfterChargeOff?: boolean;
  /** Vulnerability / dispute holds suppress escalation to legal & default notices until reviewed */
  escalationHold?: boolean;
}

export function deriveStatus(dpd: number, daysToNextDue: number | null, policy: DelinquencyPolicy, flags: StatusFlags = {}): LoanStatus {
  if (flags.fullyPaid) return flags.recoveredAfterChargeOff ? 'RECOVERED' : 'CLOSED';
  if (flags.chargedOff) return flags.recoveredAfterChargeOff ? 'RECOVERED' : 'CHARGED_OFF';
  if (flags.forbearanceActive) return 'FORBEARANCE';
  if (!flags.escalationHold) {
    if (flags.legalReferral || (policy.legalReviewFromDays !== undefined && dpd >= policy.legalReviewFromDays)) return 'LEGAL_REVIEW';
    if (dpd >= policy.defaultFromDays) return 'DEFAULT';
  }
  if (dpd >= policy.delinquentFromDays) return 'DELINQUENT';
  if (dpd >= policy.pastDueFromDays) return 'PAST_DUE';
  if (flags.restructuredActive) return 'RESTRUCTURED';
  if (daysToNextDue !== null && daysToNextDue <= policy.dueSoonDays) return 'DUE_SOON';
  return 'CURRENT';
}

export function dpdBucket(dpd: number): '0' | '1-29' | '30-59' | '60-89' | '90+' {
  if (dpd <= 0) return '0';
  if (dpd < 30) return '1-29';
  if (dpd < 60) return '30-59';
  if (dpd < 90) return '60-89';
  return '90+';
}
