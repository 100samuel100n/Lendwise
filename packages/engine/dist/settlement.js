"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.quoteSettlement = quoteSettlement;
exports.dailyAccrualPlan = dailyAccrualPlan;
const dates_1 = require("./dates");
const money_1 = require("./money");
function quoteSettlement(i) {
    const mode = i.rounding ?? 'HALF_UP';
    const days = Math.max((0, dates_1.daysBetween)(i.interestPaidThrough, i.asOf), 0);
    const accrued = (0, money_1.roundMinor)(i.outstandingPrincipalMinor * (i.annualRatePct / 100) * (0, dates_1.yearFraction)(i.interestPaidThrough, i.asOf, i.dayCount) * (days > 0 ? 1 : 0), mode);
    let fee = 0;
    const r = i.earlyRepaymentFee;
    if (r.type === 'FIXED')
        fee = r.amountMinor;
    if (r.type === 'PCT_OF_PREPAID') {
        const inWindow = r.appliesWithinMonths === undefined || r.monthsElapsed === undefined || r.monthsElapsed <= r.appliesWithinMonths;
        if (inWindow)
            fee = (0, money_1.roundMinor)(i.outstandingPrincipalMinor * (r.pct / 100), mode);
        if (r.capMinor !== undefined)
            fee = Math.min(fee, r.capMinor);
    }
    const perDiem = (0, money_1.roundMinor)(i.outstandingPrincipalMinor * (i.annualRatePct / 100) / 365, mode);
    const total = i.outstandingPrincipalMinor + accrued + i.unpaidDueInterestMinor + i.unpaidFeesMinor + i.unpaidPenaltiesMinor + i.unpaidTaxMinor + fee;
    return {
        asOf: i.asOf,
        principalMinor: i.outstandingPrincipalMinor,
        accruedInterestMinor: accrued,
        dueInterestMinor: i.unpaidDueInterestMinor,
        feesMinor: i.unpaidFeesMinor,
        penaltiesMinor: i.unpaidPenaltiesMinor,
        taxMinor: i.unpaidTaxMinor,
        earlyRepaymentFeeMinor: fee,
        totalMinor: total,
        perDiemMinor: perDiem,
        validForDays: 7,
    };
}
/**
 * Distribute scheduled interest of one instalment evenly per day so the interest receivable on the due date
 * equals the scheduled interest exactly (ledger ties to schedule).
 */
function dailyAccrualPlan(scheduledInterestMinor, periodStart, periodEnd) {
    const days = (0, dates_1.daysBetween)(periodStart, periodEnd);
    if (days <= 0)
        return [];
    const base = Math.trunc(scheduledInterestMinor / days);
    let rem = scheduledInterestMinor - base * days;
    const out = [];
    for (let k = 1; k <= days; k++) {
        const d = new Date(Date.parse(periodStart + 'T00:00:00Z') + k * 86_400_000).toISOString().slice(0, 10);
        out.push({ date: d, amountMinor: base + (rem > 0 ? 1 : 0) });
        if (rem > 0)
            rem--;
    }
    return out;
}
//# sourceMappingURL=settlement.js.map