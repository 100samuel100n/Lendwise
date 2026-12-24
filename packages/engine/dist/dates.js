"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PERIODS_PER_YEAR = void 0;
exports.parseISO = parseISO;
exports.toISO = toISO;
exports.daysBetween = daysBetween;
exports.addDays = addDays;
exports.daysInMonth = daysInMonth;
exports.isLeapYear = isLeapYear;
exports.addMonthsClamped = addMonthsClamped;
exports.addPeriods = addPeriods;
exports.yearFraction = yearFraction;
exports.maxDate = maxDate;
exports.minDate = minDate;
exports.PERIODS_PER_YEAR = {
    WEEKLY: 52,
    BIWEEKLY: 26,
    FOUR_WEEKLY: 13,
    SEMI_MONTHLY: 24,
    MONTHLY: 12,
    QUARTERLY: 4,
    SEMI_ANNUAL: 2,
    ANNUAL: 1,
};
function parseISO(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m)
        throw new Error(`Invalid ISO date: ${s}`);
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
        throw new Error(`Invalid calendar date: ${s}`);
    }
    return d;
}
function toISO(d) {
    return d.toISOString().slice(0, 10);
}
function daysBetween(a, b) {
    return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86_400_000);
}
function addDays(s, n) {
    const d = parseISO(s);
    d.setUTCDate(d.getUTCDate() + n);
    return toISO(d);
}
function daysInMonth(year, month0) {
    return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
}
function isLeapYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
function addMonthsClamped(s, months, anchorDay) {
    const d = parseISO(s);
    const day = anchorDay ?? d.getUTCDate();
    const total = d.getUTCFullYear() * 12 + d.getUTCMonth() + months;
    const y = Math.floor(total / 12);
    const m = total - y * 12;
    return toISO(new Date(Date.UTC(y, m, Math.min(day, daysInMonth(y, m)))));
}
/**
 * Date of the n-th period after `start`. Monthly-based frequencies keep the anchor day-of-month
 * (clamped to month end) so that a 31st anchor does not drift to the 28th permanently.
 */
function addPeriods(start, freq, n, anchorDay) {
    switch (freq) {
        case 'WEEKLY':
            return addDays(start, 7 * n);
        case 'BIWEEKLY':
            return addDays(start, 14 * n);
        case 'FOUR_WEEKLY':
            return addDays(start, 28 * n);
        case 'SEMI_MONTHLY': {
            const full = Math.floor(n / 2);
            const base = addMonthsClamped(start, full, anchorDay);
            return n % 2 === 0 ? base : addDays(base, 15);
        }
        case 'MONTHLY':
            return addMonthsClamped(start, n, anchorDay);
        case 'QUARTERLY':
            return addMonthsClamped(start, 3 * n, anchorDay);
        case 'SEMI_ANNUAL':
            return addMonthsClamped(start, 6 * n, anchorDay);
        case 'ANNUAL':
            return addMonthsClamped(start, 12 * n, anchorDay);
    }
}
function yearFraction(from, to, dc) {
    const a = parseISO(from);
    const b = parseISO(to);
    const actual = daysBetween(from, to);
    switch (dc) {
        case 'ACT_365':
            return actual / 365;
        case 'ACT_360':
            return actual / 360;
        case 'ACT_ACT': {
            let total = 0;
            let cursor = a;
            while (cursor < b) {
                const y = cursor.getUTCFullYear();
                const yearEnd = new Date(Date.UTC(y + 1, 0, 1));
                const end = b < yearEnd ? b : yearEnd;
                total += (end.getTime() - cursor.getTime()) / 86_400_000 / (isLeapYear(y) ? 366 : 365);
                cursor = end;
            }
            return total;
        }
        case 'THIRTY_360_US':
        case 'THIRTY_E_360': {
            let d1 = a.getUTCDate();
            let d2 = b.getUTCDate();
            if (dc === 'THIRTY_360_US') {
                const lastFeb = (d) => d.getUTCMonth() === 1 && d.getUTCDate() === daysInMonth(d.getUTCFullYear(), 1);
                if (lastFeb(a) && lastFeb(b))
                    d2 = 30;
                if (lastFeb(a))
                    d1 = 30;
                if (d2 === 31 && d1 >= 30)
                    d2 = 30;
                if (d1 === 31)
                    d1 = 30;
            }
            else {
                if (d1 === 31)
                    d1 = 30;
                if (d2 === 31)
                    d2 = 30;
            }
            const days = 360 * (b.getUTCFullYear() - a.getUTCFullYear()) + 30 * (b.getUTCMonth() - a.getUTCMonth()) + (d2 - d1);
            return days / 360;
        }
    }
}
function maxDate(a, b) {
    return a >= b ? a : b;
}
function minDate(a, b) {
    return a <= b ? a : b;
}
//# sourceMappingURL=dates.js.map