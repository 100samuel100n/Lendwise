"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeFees = computeFees;
exports.priceLoan = priceLoan;
exports.validateProductConfig = validateProductConfig;
const engine_1 = require("@lending/engine");
function computeFees(cfg, principalMinor) {
    const out = { upfrontPaidMinor: 0, upfrontDeductedMinor: 0, financedMinor: 0, recurringPerInstallmentMinor: 0, taxOnUpfrontMinor: 0, lines: [] };
    for (const f of cfg.fees ?? []) {
        let amount = f.kind === 'PERCENT_OF_PRINCIPAL' ? Math.round((principalMinor * (f.pct ?? 0)) / 100) : f.amountMinor ?? 0;
        const tax = f.taxable && cfg.taxRatePct ? Math.round((amount * cfg.taxRatePct) / 100) : 0;
        amount += tax;
        out.lines.push({ code: f.code, name: f.name, amountMinor: amount, timing: f.timing });
        if (f.timing === 'UPFRONT_PAID')
            out.upfrontPaidMinor += amount;
        else if (f.timing === 'UPFRONT_DEDUCTED')
            out.upfrontDeductedMinor += amount;
        else if (f.timing === 'FINANCED')
            out.financedMinor += amount;
        else
            out.recurringPerInstallmentMinor += amount;
        if (f.timing !== 'RECURRING')
            out.taxOnUpfrontMinor += tax;
    }
    return out;
}
/** One pricing function used by the public calculator, offers AND origination — so what is shown is what is contracted. */
function priceLoan(i) {
    const fees = computeFees(i.cfg, i.principalMinor);
    const method = i.cfg.interestMethod;
    const quote = (0, engine_1.buildQuote)({
        aprConvention: i.aprConvention,
        upfrontChargesMinor: fees.upfrontPaidMinor + fees.upfrontDeductedMinor,
        financedChargesMinor: fees.financedMinor,
        schedule: {
            principalMinor: i.principalMinor, currency: i.cfg.currency, annualRatePct: i.annualRatePct, termPeriods: i.termPeriods, frequency: i.frequency, startDate: i.startDate,
            firstDueDate: i.firstDueDate, method, dayCount: (i.dayCount ?? i.cfg.dayCount ?? 'ACT_365'), interestOnlyPeriods: i.interestOnlyPeriods ?? 0, balloonMinor: i.balloonMinor, recurringFeeMinor: fees.recurringPerInstallmentMinor,
        },
    });
    return { quote, fees };
}
function validateProductConfig(c) {
    const p = [];
    if (c.maxAmountMinor < c.minAmountMinor)
        p.push('Maximum amount is below minimum amount');
    if (c.maxTermPeriods < c.minTermPeriods)
        p.push('Maximum term is below minimum term');
    if (c.interestMethod === 'FLAT_RATE')
        p.push('NOTICE: flat-rate pricing is restricted in some markets — compliance must confirm for every country selected');
    if (c.secured && !c.collateralTypes?.length)
        p.push('Secured products must list accepted collateral types');
    if (c.secured && c.maxLtvPct === undefined)
        p.push('Secured products need a maximum LTV');
    if (c.rateType === 'VARIABLE' && !c.referenceRate)
        p.push('Variable-rate products need a reference rate');
    if (!c.allocationOrder.includes('PRINCIPAL') || !c.allocationOrder.includes('INTEREST'))
        p.push('Allocation order must include INTEREST and PRINCIPAL');
    if (c.balloonAllowed && c.interestMethod !== 'ANNUITY')
        p.push('Balloon payments are only supported with the ANNUITY method');
    if (c.fees.some((f) => f.timing === 'UPFRONT_PAID'))
        p.push('UPFRONT_PAID fees are not supported — use UPFRONT_DEDUCTED, FINANCED or RECURRING');
    if (c.delinquencyPolicy.defaultFromDays < c.delinquencyPolicy.delinquentFromDays)
        p.push('Default threshold must not precede delinquency threshold');
    return p; // entries starting with NOTICE are advisory; callers decide whether to block
}
//# sourceMappingURL=pricing.js.map