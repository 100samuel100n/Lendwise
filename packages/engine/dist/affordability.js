"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.monthlyEquivalent = monthlyEquivalent;
exports.assessAffordability = assessAffordability;
const dates_1 = require("./dates");
const money_1 = require("./money");
const schedule_1 = require("./schedule");
function monthlyEquivalent(paymentMinor, frequency) {
    return (0, money_1.roundMinor)((paymentMinor * dates_1.PERIODS_PER_YEAR[frequency]) / 12);
}
function pct(n, d) {
    return d > 0 ? Number(((n / d) * 100).toFixed(2)) : null;
}
function paymentFor(loan, ratePctDelta = 0) {
    const s = (0, schedule_1.generateSchedule)({
        principalMinor: loan.principalMinor,
        currency: loan.currency,
        annualRatePct: Math.max(0, loan.annualRatePct + ratePctDelta),
        termPeriods: loan.termPeriods,
        frequency: loan.frequency,
        startDate: loan.startDate,
        method: loan.method === 'BULLET' ? 'BULLET' : loan.method,
    });
    // use the maximum instalment (conservative) for declining / balloon structures
    const max = Math.max(...s.installments.map((i) => i.totalMinor));
    return monthlyEquivalent(loan.method === 'BULLET' ? s.installments[0].totalMinor / loan.termPeriods : max, loan.frequency);
}
function assessAffordability(i) {
    const payment = paymentFor(i.loan);
    const postDebtMonthly = i.existingDebtPaymentsMonthlyMinor + payment;
    const disposableBefore = i.netMonthlyIncomeMinor - i.essentialExpensesMonthlyMinor - i.existingDebtPaymentsMonthlyMinor;
    const disposableAfter = disposableBefore - payment;
    const securedDebt = (i.existingSecuredDebtAgainstCollateralMinor ?? 0) + i.loan.principalMinor;
    const ltv = i.collateralValueMinor ? pct(securedDebt, i.collateralValueMinor) : null;
    const p = i.policy;
    const checks = [];
    const add = (key, label, value, threshold, comparator) => {
        if (threshold === undefined || threshold === null) {
            checks.push({ key, label, value, threshold: null, comparator, status: 'NOT_CONFIGURED' });
            return;
        }
        const ok = value !== null && (comparator === '<=' ? value <= threshold : value >= threshold);
        checks.push({ key, label, value, threshold, comparator, status: ok ? 'PASS' : 'FAIL' });
    };
    const dtiPost = pct(postDebtMonthly, i.grossMonthlyIncomeMinor);
    const pti = pct(payment, i.netMonthlyIncomeMinor);
    add('dti_post', 'Debt-to-income after loan (%)', dtiPost, p.maxDtiPct, '<=');
    add('payment_to_income', 'Repayment-to-income (%)', pti, p.maxPaymentToIncomePct, '<=');
    add('disposable_post', 'Disposable income after loan', disposableAfter, p.minDisposableAfterLoanMinor, '>=');
    add('residual', 'Residual income', disposableAfter, p.minResidualIncomeMinor, '>=');
    if (i.collateralValueMinor !== undefined)
        add('ltv', 'Loan-to-value (%)', ltv, p.maxLtvPct, '<=');
    const stress = (p.stressScenarios ?? []).map((sc) => {
        const pay = paymentFor(i.loan, sc.rateShockPctPoints ?? 0);
        const gross = i.grossMonthlyIncomeMinor * (1 + (sc.incomeShockPct ?? 0) / 100);
        const net = i.netMonthlyIncomeMinor * (1 + (sc.incomeShockPct ?? 0) / 100);
        const exp = i.essentialExpensesMonthlyMinor * (1 + (sc.expenseShockPct ?? 0) / 100);
        const disp = Math.round(net - exp - i.existingDebtPaymentsMonthlyMinor - pay);
        const dti = pct(i.existingDebtPaymentsMonthlyMinor + pay, gross);
        const floor = p.minDisposableAfterLoanMinor;
        const status = floor === undefined ? 'NOT_CONFIGURED' : disp >= Math.min(floor, 0) ? 'PASS' : 'FAIL';
        return { name: sc.name, monthlyPaymentMinor: pay, disposablePostLoanMinor: disp, dtiPostLoanPct: dti, status };
    });
    const configured = checks.filter((c) => c.status !== 'NOT_CONFIGURED');
    const reasons = [];
    let outcome;
    if (configured.length === 0) {
        outcome = 'REFER';
        reasons.push('No approved affordability policy configured for this product/jurisdiction');
    }
    else if (configured.some((c) => c.status === 'FAIL')) {
        outcome = 'FAIL';
        configured.filter((c) => c.status === 'FAIL').forEach((c) => reasons.push(`${c.label} outside policy limit`));
    }
    else if (stress.some((s) => s.status === 'FAIL')) {
        outcome = 'REFER';
        reasons.push('Passes base case but fails at least one stress scenario');
    }
    else {
        outcome = 'PASS';
    }
    if (disposableAfter < 0 && outcome === 'PASS') {
        outcome = 'REFER';
        reasons.push('Negative post-loan disposable income');
    }
    return {
        proposedMonthlyPaymentMinor: payment,
        totalExistingDebtMinor: i.existingDebtTotalMinor,
        totalProposedDebtMinor: i.existingDebtTotalMinor + i.loan.principalMinor,
        dtiCurrentPct: pct(i.existingDebtPaymentsMonthlyMinor, i.grossMonthlyIncomeMinor),
        dtiPostLoanPct: dtiPost,
        paymentToIncomePct: pti,
        disposableIncomeBeforeMinor: disposableBefore,
        disposableIncomePostLoanMinor: disposableAfter,
        residualIncomeMinor: disposableAfter,
        ltvPct: ltv,
        checks,
        stress,
        outcome,
        outcomeReasons: reasons,
    };
}
//# sourceMappingURL=affordability.js.map