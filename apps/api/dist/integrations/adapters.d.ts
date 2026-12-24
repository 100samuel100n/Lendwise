import { AppConfig } from '../config/config';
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
    pull(req: {
        country: string;
        applicationId: string;
        consentId: string;
        subject: {
            firstName: string;
            lastName: string;
            dateOfBirth: string;
            postalCode?: string;
        };
        identifierToken?: string;
    }): Promise<CreditSummary>;
}
export type AuthoritativeResult = 'MATCH' | 'PARTIAL' | 'NO_MATCH' | 'UNAVAILABLE';
export interface IdentitySourcePort {
    readonly name: string;
    /** Checks identity data against an AUTHORITATIVE source (government register / eID / bank-ID / regulated KYC utility). */
    verify(req: {
        country: string;
        firstName: string;
        lastName: string;
        dateOfBirth: string;
        documentType: string;
        documentNumberLast4?: string;
    }): Promise<{
        result: AuthoritativeResult;
        reference: string;
        source: string;
        simulated: boolean;
    }>;
}
export interface BankVerificationPort {
    readonly name: string;
    /** Confirmation-of-payee / account-ownership verification. */
    verify(req: {
        country: string;
        currency: string;
        holderName: string;
        accountIdentifier: string;
    }): Promise<{
        verified: boolean;
        nameMatchScore: number;
        method: string;
        reference: string;
        simulated: boolean;
    }>;
}
export interface PaymentRailPort {
    readonly name: string;
    submitCredit(req: {
        reference: string;
        amountMinor: number;
        currency: string;
        rail: string;
        beneficiary: {
            name: string;
            account: string;
            routing?: string;
            country: string;
        };
        idempotencyKey: string;
    }): Promise<{
        railReference: string;
        status: 'SUBMITTED' | 'REJECTED';
        simulated: boolean;
        reason?: string;
    }>;
    collectDebit(req: {
        reference: string;
        amountMinor: number;
        currency: string;
        mandateReference: string;
        idempotencyKey: string;
    }): Promise<{
        railReference: string;
        status: 'SUBMITTED' | 'REJECTED';
        simulated: boolean;
    }>;
}
/** Rails typically used per market (names only — operator contracts & formats are configured per integration). */
export declare const RAILS_BY_COUNTRY: Record<string, string[]>;
export declare class IntegrationGuard {
    private readonly cfg;
    constructor(cfg: AppConfig);
    /** Sandbox adapters are only permitted outside production, or in production when ALLOW_SANDBOX_ADAPTERS is explicitly true. */
    assertSandboxAllowed(port: string): void;
}
export declare class SandboxCreditBureau implements CreditBureauPort {
    private readonly guard;
    readonly name = "sandbox";
    constructor(guard: IntegrationGuard);
    pull(req: Parameters<CreditBureauPort['pull']>[0]): Promise<CreditSummary>;
}
export declare class SandboxIdentitySource implements IdentitySourcePort {
    private readonly guard;
    readonly name = "sandbox";
    constructor(guard: IntegrationGuard);
    verify(req: Parameters<IdentitySourcePort['verify']>[0]): Promise<{
        result: AuthoritativeResult;
        reference: string;
        source: string;
        simulated: boolean;
    }>;
}
export declare class SandboxBankVerification implements BankVerificationPort {
    private readonly guard;
    readonly name = "sandbox";
    constructor(guard: IntegrationGuard);
    verify(req: Parameters<BankVerificationPort['verify']>[0]): Promise<{
        verified: boolean;
        nameMatchScore: number;
        method: string;
        reference: string;
        simulated: boolean;
    }>;
}
export declare class SandboxPaymentRail implements PaymentRailPort {
    private readonly guard;
    readonly name = "sandbox";
    constructor(guard: IntegrationGuard);
    submitCredit(req: Parameters<PaymentRailPort['submitCredit']>[0]): Promise<{
        railReference: string;
        status: "SUBMITTED";
        simulated: boolean;
    }>;
    collectDebit(req: Parameters<PaymentRailPort['collectDebit']>[0]): Promise<{
        railReference: string;
        status: "SUBMITTED";
        simulated: boolean;
    }>;
}
export declare const CREDIT_BUREAU: unique symbol;
export declare const IDENTITY_SOURCE: unique symbol;
export declare const BANK_VERIFICATION: unique symbol;
export declare const PAYMENT_RAIL: unique symbol;
