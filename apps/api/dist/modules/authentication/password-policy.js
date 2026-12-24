"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.passwordProblems = passwordProblems;
const COMMON = ['password', 'qwerty', 'letmein', '123456', 'welcome', 'iloveyou', 'admin', 'monkey', 'dragon', 'football', 'baseball', 'sunshine', 'princess', 'login'];
/** Length/complexity is validated by the shared zod schema; this adds contextual & common-password checks. */
function passwordProblems(pw, email) {
    const lower = pw.toLowerCase();
    if (COMMON.some((c) => lower.includes(c)))
        return 'That password is too common. Choose something less predictable.';
    const local = email.split('@')[0].toLowerCase();
    if (local.length >= 4 && lower.includes(local))
        return 'Your password should not contain your email name.';
    if (/(.)\1{5,}/.test(pw))
        return 'Avoid long runs of the same character.';
    return null;
}
//# sourceMappingURL=password-policy.js.map