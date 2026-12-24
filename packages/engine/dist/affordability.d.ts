import { Frequency } from './dates';
import { InterestMethod } from './schedule';
/**
 * Independent affordability engine.
 * These are ASSESSMENT INPUTS, not universal approval thresholds. Every threshold comes from a
 * legally-reviewed policy supplied per product + jurisdiction. Absent policy ⇒ REFER (never default-approve).
 */
export interface AffordabilityPolicy {
    maxDtiPct?: number;
    maxPaymentToIncomePct?: number;
    minDisposableAfterLoanMinor?: number;
    minResidualIncomeMinor?: number;
    maxLtvPct?: number;
    stressScenarios?: StressScenario[];
}
export interface StressScenario {
    name: string;
    rateShockPctPoints?: number;
    incomeShockPct?: number;
    expenseShockPct?: number;
}
export interface AffordabilityLoan {
    principalMinor: number;
    annualRatePct: number;
    termPeriods: number;
    frequency: Frequency;
    method: InterestMethod;
    currency: string;
    startDate: string;
}
export interface AffordabilityInput {
    grossMonthlyIncomeMinor: number;
    netMonthlyIncomeMinor: number;
    essentialExpensesMonthlyMinor: number;
    existingDebtPaymentsMonthlyMinor: number;
    existingDebtTotalMinor: number;
    loan: AffordabilityLoan;
    collateralValueMinor?: number;
    existingSecuredDebtAgainstCollateralMinor?: number;
    policy: AffordabilityPolicy;
}
export interface AffordabilityCheck {
    key: string;
    label: string;
    value: number | null;
    threshold: number | null;
    comparator: '<=' | '>=';
    status: 'PASS' | 'FAIL' | 'NOT_CONFIGURED';
}
export interface AffordabilityResult {
    proposedMonthlyPaymentMinor: number;
    totalExistingDebtMinor: number;
    totalProposedDebtMinor: number;
    dtiCurrentPct: number | null;
    dtiPostLoanPct: number | null;
    paymentToIncomePct: number | null;
    disposableIncomeBeforeMinor: number;
    disposableIncomePostLoanMinor: number;
    residualIncomeMinor: number;
    ltvPct: number | null;
    checks: AffordabilityCheck[];
    stress: {
        name: string;
        monthlyPaymentMinor: number;
        disposablePostLoanMinor: number;
        dtiPostLoanPct: number | null;
        status: 'PASS' | 'FAIL' | 'NOT_CONFIGURED';
    }[];
    outcome: 'PASS' | 'FAIL' | 'REFER';
    outcomeReasons: string[];
}
export declare function monthlyEquivalent(paymentMinor: number, frequency: Frequency): number;
export declare function assessAffordability(i: AffordabilityInput): AffordabilityResult;
