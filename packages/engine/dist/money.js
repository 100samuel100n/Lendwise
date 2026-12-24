"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.currencyExponent = currencyExponent;
exports.roundMinor = roundMinor;
exports.toMinor = toMinor;
exports.fromMinor = fromMinor;
exports.formatMoney = formatMoney;
exports.splitEvenly = splitEvenly;
exports.sum = sum;
const ZERO_DECIMAL = new Set(['JPY', 'KRW', 'ISK', 'VND', 'CLP', 'PYG', 'UGX', 'XAF', 'XOF']);
const THREE_DECIMAL = new Set(['BHD', 'KWD', 'OMR', 'JOD', 'TND']);
function currencyExponent(currency) {
    const c = currency.toUpperCase();
    if (ZERO_DECIMAL.has(c))
        return 0;
    if (THREE_DECIMAL.has(c))
        return 3;
    return 2;
}
/** Round a (transient) float to an integer using the given mode. Guards against binary float artefacts. */
function roundMinor(value, mode = 'HALF_UP') {
    if (!Number.isFinite(value))
        throw new Error('roundMinor: non-finite value');
    const v = Number(value.toPrecision(15));
    const sign = v < 0 ? -1 : 1;
    const a = Math.abs(v);
    const floor = Math.floor(a);
    const diff = a - floor;
    let r;
    switch (mode) {
        case 'DOWN':
            r = floor;
            break;
        case 'UP':
            r = diff > 1e-9 ? floor + 1 : floor;
            break;
        case 'HALF_EVEN':
            if (Math.abs(diff - 0.5) < 1e-9)
                r = floor % 2 === 0 ? floor : floor + 1;
            else
                r = diff > 0.5 ? floor + 1 : floor;
            break;
        default:
            r = diff >= 0.5 - 1e-9 ? floor + 1 : floor;
    }
    return sign * r;
}
function toMinor(amount, currency, mode = 'HALF_UP') {
    const n = typeof amount === 'string' ? Number(amount) : amount;
    return roundMinor(n * 10 ** currencyExponent(currency), mode);
}
function fromMinor(minor, currency) {
    return minor / 10 ** currencyExponent(currency);
}
function formatMoney(minor, currency, locale = 'en') {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(fromMinor(minor, currency));
}
/** Split `total` across `n` buckets as evenly as possible, remainder distributed to the first buckets. */
function splitEvenly(total, n) {
    if (n <= 0)
        return [];
    const base = Math.trunc(total / n);
    let rem = total - base * n;
    return Array.from({ length: n }, () => {
        if (rem > 0) {
            rem -= 1;
            return base + 1;
        }
        return base;
    });
}
function sum(values) {
    return values.reduce((a, b) => a + b, 0);
}
//# sourceMappingURL=money.js.map