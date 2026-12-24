"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.unitPeriods = unitPeriods;
exports.computeApr = computeApr;
exports.buildAprCashflows = buildAprCashflows;
exports.roundApr = roundApr;
const dates_1 = require("./dates");
function solve(f, lo, hi) {
    let flo = f(lo);
    let fhi = f(hi);
    let guard = 0;
    while (flo * fhi > 0 && guard++ < 60) {
        hi *= 2;
        fhi = f(hi);
    }
    if (flo * fhi > 0)
        throw new Error('APR solver failed to bracket a root');
    for (let i = 0; i < 300; i++) {
        const mid = (lo + hi) / 2;
        const fm = f(mid);
        if (Math.abs(fm) < 1e-9)
            return mid;
        if (flo * fm < 0) {
            hi = mid;
            fhi = fm;
        }
        else {
            lo = mid;
            flo = fm;
        }
    }
    return (lo + hi) / 2;
}
/** Fractional unit-periods between start and date under a payment frequency (Reg Z "unit period" method). */
function unitPeriods(start, date, freq) {
    if (date <= start)
        return 0;
    let n = 0;
    while ((0, dates_1.addPeriods)(start, freq, n + 1) <= date)
        n++;
    const a = (0, dates_1.addPeriods)(start, freq, n);
    const b = (0, dates_1.addPeriods)(start, freq, n + 1);
    const frac = a === date ? 0 : (0, dates_1.daysBetween)(a, date) / (0, dates_1.daysBetween)(a, b);
    return n + frac;
}
function computeApr(flows, convention, frequency = 'MONTHLY') {
    if (flows.length < 2)
        throw new Error('Need at least two cashflows');
    const sorted = [...flows].sort((a, b) => a.date.localeCompare(b.date));
    const t0 = sorted[0].date;
    if (convention === 'EU_ANNEX_I') {
        const npv = (x) => sorted.reduce((s, c) => s + c.amountMinor / Math.pow(1 + x, (0, dates_1.daysBetween)(t0, c.date) / 365), 0);
        const x = solve(npv, -0.9, 1);
        return { aprPct: x * 100 };
    }
    const ts = sorted.map((c) => unitPeriods(t0, c.date, frequency));
    const npv = (i) => sorted.reduce((s, c, k) => s + c.amountMinor / Math.pow(1 + i, ts[k]), 0);
    const i = solve(npv, -0.5, 0.5);
    return { aprPct: i * dates_1.PERIODS_PER_YEAR[frequency] * 100 };
}
function buildAprCashflows(schedule, principalMinor, startDate, upfrontChargesMinor = 0) {
    const flows = [{ date: startDate, amountMinor: principalMinor }];
    if (upfrontChargesMinor)
        flows.push({ date: startDate, amountMinor: -upfrontChargesMinor });
    for (const i of schedule.installments)
        flows.push({ date: i.dueDate, amountMinor: -i.totalMinor });
    return flows;
}
function roundApr(aprPct, convention) {
    // Display precision is jurisdictional; EU/UK commonly 1dp, US Reg Z 2dp. Compliance config should override.
    const dp = convention === 'US_REG_Z' ? 2 : 1;
    return Number(aprPct.toFixed(dp));
}
//# sourceMappingURL=apr.js.map