"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.daysPastDue = daysPastDue;
exports.nextDue = nextDue;
exports.deriveStatus = deriveStatus;
exports.dpdBucket = dpdBucket;
const dates_1 = require("./dates");
function daysPastDue(arrears, asOf) {
    const overdue = arrears.filter((a) => a.unpaidMinor > 0 && a.dueDate < asOf);
    if (overdue.length === 0)
        return 0;
    const oldest = overdue.map((a) => a.dueDate).sort()[0];
    return (0, dates_1.daysBetween)(oldest, asOf);
}
function nextDue(arrears, asOf) {
    return arrears.filter((a) => a.unpaidMinor > 0 && a.dueDate >= asOf).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
}
function deriveStatus(dpd, daysToNextDue, policy, flags = {}) {
    if (flags.fullyPaid)
        return flags.recoveredAfterChargeOff ? 'RECOVERED' : 'CLOSED';
    if (flags.chargedOff)
        return flags.recoveredAfterChargeOff ? 'RECOVERED' : 'CHARGED_OFF';
    if (flags.forbearanceActive)
        return 'FORBEARANCE';
    if (!flags.escalationHold) {
        if (flags.legalReferral || (policy.legalReviewFromDays !== undefined && dpd >= policy.legalReviewFromDays))
            return 'LEGAL_REVIEW';
        if (dpd >= policy.defaultFromDays)
            return 'DEFAULT';
    }
    if (dpd >= policy.delinquentFromDays)
        return 'DELINQUENT';
    if (dpd >= policy.pastDueFromDays)
        return 'PAST_DUE';
    if (flags.restructuredActive)
        return 'RESTRUCTURED';
    if (daysToNextDue !== null && daysToNextDue <= policy.dueSoonDays)
        return 'DUE_SOON';
    return 'CURRENT';
}
function dpdBucket(dpd) {
    if (dpd <= 0)
        return '0';
    if (dpd < 30)
        return '1-29';
    if (dpd < 60)
        return '30-59';
    if (dpd < 90)
        return '60-89';
    return '90+';
}
//# sourceMappingURL=delinquency.js.map