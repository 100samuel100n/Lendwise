"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isUuid = exports.sleep = exports.SENSITIVE_KEYS = void 0;
exports.redact = redact;
exports.SENSITIVE_KEYS = /(ssn|sin|nino|tfn|ird|password|passwd|secret|token|authorization|cookie|national_?identifier|identifier_?value|document_?number|iban|account_?number|routing|card|cvv|cvc|private_?key|dek|otp|code|mrz)/i;
/** Deep-redact sensitive keys so values never reach logs, audit payloads, analytics or error trackers. */
function redact(input, depth = 0) {
    if (depth > 6 || input === null || typeof input !== 'object')
        return input;
    if (Array.isArray(input))
        return input.map((x) => redact(x, depth + 1));
    const out = {};
    for (const [k, v] of Object.entries(input))
        out[k] = exports.SENSITIVE_KEYS.test(k) ? '[REDACTED]' : redact(v, depth + 1);
    return out;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
exports.sleep = sleep;
const isUuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
exports.isUuid = isUuid;
//# sourceMappingURL=util.js.map