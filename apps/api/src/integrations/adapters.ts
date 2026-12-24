import { createHash } from 'node:crypto';
import { Injectable, Inject } from '@nestjs/common';
import { CONFIG, AppConfig } from '../config/config';

/**
 * EXTERNAL INTEGRATION PORTS. The platform owns the customer experience, data model, decisions and controls; it does NOT embed
 * third-party forms. Authoritative data (credit bureaus, national identity registers, bank-account ownership, payment rails)
 * comes through these narrow ports. Concrete production adapters are market-specific contracts and must be supplied.
 * Sandbox adapters return SIMULATED results, are labelled `simulated: true` everywhere and refuse to run in production.
 */
export interface CreditSummary {
  simulated: boolean;
  bureau: string;
  reportRef: string;
  score?: number;
  scoreScale?: [number, number];
  activeAccounts: number;
  totalBalanceMinor: number;
  currency: string;
  delinquencies24m: number;
  maxDelinquencyDays: number;
  utilisationPct: number;
  creditHistoryMonths: number;
  inquiries6m: number;
  defaults: number;
  bankruptcies: number;
}
export interface CreditBureauPort {
  readonly name: string;
  pull(req: { country: string; applicationId: string; consentId: string; subject: { firstName: string; lastName: string; dateOfBirth: string; postalCode?: string }; identifierToken?: string }): Promise<CreditSummary>;
}

export type AuthoritativeResult = 'MATCH' | 'PARTIAL' | 'NO_MATCH' | 'UNAVAILABLE';
export interface IdentitySourcePort {
  readonly name: string;
  /** Checks identity data against an AUTHORITATIVE source (government register / eID / bank-ID / regulated KYC utility). */
  verify(req: { country: string; firstName: string; lastName: string; dateOfBirth: string; documentType: string; documentNumberLast4?: string }): Promise<{ result: AuthoritativeResult; reference: string; source: string; simulated: boolean }>;
}

export interface BankVerificationPort {
  readonly name: string;
  /** Confirmation-of-payee / account-ownership verification. */
  verify(req: { country: string; currency: string; holderName: string; accountIdentifier: string }): Promise<{ verified: boolean; nameMatchScore: number; method: string; reference: string; simulated: boolean }>;
}

export interface PaymentRailPort {
  readonly name: string;
  submitCredit(req: { reference: string; amountMinor: number; currency: string; rail: string; beneficiary: { name: string; account: string; routing?: string; country: string }; idempotencyKey: string }): Promise<{ railReference: string; status: 'SUBMITTED' | 'REJECTED'; simulated: boolean; reason?: string }>;
  collectDebit(req: { reference: string; amountMinor: number; currency: string; mandateReference: string; idempotencyKey: string }): Promise<{ railReference: string; status: 'SUBMITTED' | 'REJECTED'; simulated: boolean }>;
}

/** Rails typically used per market (names only — operator contracts & formats are configured per integration). */
export const RAILS_BY_COUNTRY: Record<string, string[]> = {
  US: ['ACH', 'RTP', 'FEDNOW', 'WIRE'], CA: ['EFT', 'INTERAC', 'LYNX'], GB: ['FASTER_PAYMENTS', 'BACS', 'CHAPS'],
  DE: ['SEPA_CT', 'SEPA_INSTANT'], FR: ['SEPA_CT', 'SEPA_INSTANT'], NL: ['SEPA_CT', 'SEPA_INSTANT'], BE: ['SEPA_CT', 'SEPA_INSTANT'], SE: ['SEPA_CT', 'BANKGIROT', 'SWISH'],
  DK: ['SEPA_CT', 'DANISH_CLEARING'], FI: ['SEPA_CT', 'SEPA_INSTANT'], ES: ['SEPA_CT', 'SEPA_INSTANT', 'BIZUM'], IT: ['SEPA_CT', 'SEPA_INSTANT'], PT: ['SEPA_CT', 'SEPA_INSTANT'],
  AU: ['BECS', 'NPP'], NZ: ['BECS_NZ'], CH: ['SIC', 'SEPA_CT'], NO: ['NICS', 'SEPA_CT'], IE: ['SEPA_CT', 'SEPA_INSTANT'], AT: ['SEPA_CT', 'SEPA_INSTANT'], LU: ['SEPA_CT', 'SEPA_INSTANT'], SG: ['FAST', 'GIRO'], JP: ['ZENGIN'],
};

const h = (s: string) => parseInt(createHash('sha256').update(s).digest('hex').slice(0, 8), 16);

@Injectable()
export class IntegrationGuard {
  constructor(@Inject(CONFIG) private readonly cfg: AppConfig) {}
  /** Sandbox adapters are only permitted outside production, or in production when ALLOW_SANDBOX_ADAPTERS is explicitly true. */
  assertSandboxAllowed(port: string) {
    if (this.cfg.APP_ENV === 'production' && !this.cfg.ALLOW_SANDBOX_ADAPTERS) throw new Error(`Sandbox ${port} adapter refused in production. Configure a real adapter.`);
  }
}

@Injectable()
export class SandboxCreditBureau implements CreditBureauPort {
  readonly name = 'sandbox';
  constructor(private readonly guard: IntegrationGuard) {}
  async pull(req: Parameters<CreditBureauPort['pull']>[0]): Promise<CreditSummary> {
    this.guard.assertSandboxAllowed('credit-bureau');
    const seed = h(`${req.subject.firstName}|${req.subject.lastName}|${req.subject.dateOfBirth}`);
    const delinq = seed % 7 === 0 ? 2 : seed % 5 === 0 ? 1 : 0;
    return { simulated: true, bureau: 'SANDBOX', reportRef: `SIM-${seed.toString(16).toUpperCase()}`, score: 540 + (seed % 300), scoreScale: [300, 850], activeAccounts: 1 + (seed % 6), totalBalanceMinor: (seed % 40) * 100_000, currency: 'USD', delinquencies24m: delinq, maxDelinquencyDays: delinq * 30, utilisationPct: seed % 90, creditHistoryMonths: 6 + (seed % 180), inquiries6m: seed % 5, defaults: seed % 23 === 0 ? 1 : 0, bankruptcies: 0 };
  }
}

@Injectable()
export class SandboxIdentitySource implements IdentitySourcePort {
  readonly name = 'sandbox';
  constructor(private readonly guard: IntegrationGuard) {}
  async verify(req: Parameters<IdentitySourcePort['verify']>[0]) {
    this.guard.assertSandboxAllowed('identity-source');
    const nomatch = /nomatch/i.test(req.lastName);
    const unavailable = /unavail/i.test(req.lastName);
    return { result: (unavailable ? 'UNAVAILABLE' : nomatch ? 'NO_MATCH' : 'MATCH') as AuthoritativeResult, reference: `SIM-ID-${h(req.lastName + req.dateOfBirth).toString(16)}`, source: 'SANDBOX (simulated)', simulated: true };
  }
}

@Injectable()
export class SandboxBankVerification implements BankVerificationPort {
  readonly name = 'sandbox';
  constructor(private readonly guard: IntegrationGuard) {}
  async verify(req: Parameters<BankVerificationPort['verify']>[0]) {
    this.guard.assertSandboxAllowed('bank-verification');
    const bad = /000000$/.test(req.accountIdentifier);
    return { verified: !bad, nameMatchScore: bad ? 0.3 : 1, method: 'SANDBOX', reference: `SIM-BV-${h(req.accountIdentifier).toString(16)}`, simulated: true };
  }
}

@Injectable()
export class SandboxPaymentRail implements PaymentRailPort {
  readonly name = 'sandbox';
  constructor(private readonly guard: IntegrationGuard) {}
  async submitCredit(req: Parameters<PaymentRailPort['submitCredit']>[0]) {
    this.guard.assertSandboxAllowed('payment-rail');
    return { railReference: `SIM-${req.rail}-${h(req.idempotencyKey).toString(16)}`, status: 'SUBMITTED' as const, simulated: true };
  }
  async collectDebit(req: Parameters<PaymentRailPort['collectDebit']>[0]) {
    this.guard.assertSandboxAllowed('payment-rail');
    return { railReference: `SIM-DD-${h(req.idempotencyKey).toString(16)}`, status: 'SUBMITTED' as const, simulated: true };
  }
}

export const CREDIT_BUREAU = Symbol('CREDIT_BUREAU');
export const IDENTITY_SOURCE = Symbol('IDENTITY_SOURCE');
export const BANK_VERIFICATION = Symbol('BANK_VERIFICATION');
export const PAYMENT_RAIL = Symbol('PAYMENT_RAIL');
