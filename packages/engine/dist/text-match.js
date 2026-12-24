"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeName = normalizeName;
exports.jaro = jaro;
exports.jaroWinkler = jaroWinkler;
exports.levenshtein = levenshtein;
exports.nameSimilarity = nameSimilarity;
exports.screenSubject = screenSubject;
/** Name normalisation and fuzzy matching for identity matching, duplicate detection and watch-list screening. */
const SPECIAL = { 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'đ': 'd', 'ð': 'd', 'þ': 'th', 'ł': 'l', 'ı': 'i' };
function normalizeName(s) {
    const folded = s
        .normalize('NFKD')
        .replace(/\p{M}+/gu, '')
        .toLowerCase()
        .replace(/[ßæœøđðþłı]/g, (c) => SPECIAL[c] ?? c);
    return folded.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}
function jaro(a, b) {
    if (a === b)
        return 1;
    if (!a.length || !b.length)
        return 0;
    const range = Math.max(Math.floor(Math.max(a.length, b.length) / 2) - 1, 0);
    const am = new Array(a.length).fill(false);
    const bm = new Array(b.length).fill(false);
    let matches = 0;
    for (let i = 0; i < a.length; i++) {
        const lo = Math.max(0, i - range);
        const hi = Math.min(i + range + 1, b.length);
        for (let j = lo; j < hi; j++) {
            if (!bm[j] && a[i] === b[j]) {
                am[i] = bm[j] = true;
                matches++;
                break;
            }
        }
    }
    if (!matches)
        return 0;
    let t = 0;
    let k = 0;
    for (let i = 0; i < a.length; i++) {
        if (am[i]) {
            while (!bm[k])
                k++;
            if (a[i] !== b[k])
                t++;
            k++;
        }
    }
    return (matches / a.length + matches / b.length + (matches - t / 2) / matches) / 3;
}
function jaroWinkler(a, b, p = 0.1) {
    const j = jaro(a, b);
    let l = 0;
    while (l < 4 && l < a.length && l < b.length && a[l] === b[l])
        l++;
    return j + l * p * (1 - j);
}
function levenshtein(a, b) {
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
    for (let j = 0; j <= b.length; j++)
        dp[0][j] = j;
    for (let i = 1; i <= a.length; i++)
        for (let j = 1; j <= b.length; j++)
            dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return dp[a.length][b.length];
}
/** 0..1 similarity robust to token order, middle names and initials. */
function nameSimilarity(a, b) {
    const ta = normalizeName(a).split(' ').filter(Boolean);
    const tb = normalizeName(b).split(' ').filter(Boolean);
    if (!ta.length || !tb.length)
        return 0;
    const sorted = jaroWinkler([...ta].sort().join(' '), [...tb].sort().join(' '));
    // best-token assignment (handles extra middle names and initials)
    const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
    const used = new Set();
    let total = 0;
    for (const s of short) {
        let best = 0;
        let bi = -1;
        long.forEach((l, i) => {
            if (used.has(i))
                return;
            const score = s.length === 1 || l.length === 1 ? (s[0] === l[0] ? 0.85 : 0) : jaroWinkler(s, l);
            if (score > best) {
                best = score;
                bi = i;
            }
        });
        if (bi >= 0)
            used.add(bi);
        total += best;
    }
    const assign = total / short.length;
    const lengthPenalty = short.length === long.length ? 1 : 0.97 ** (long.length - short.length);
    return Math.max(sorted, assign * lengthPenalty);
}
/**
 * Produces an alert for HUMAN REVIEW. A hit is never an automatic rejection:
 * sanctions/PEP/AML outcomes follow documented, risk-based escalation.
 */
function screenSubject(subject, rec, thresholds = { possible: 0.88, strong: 0.95 }) {
    let best = 0;
    let bestName = '';
    for (const n of rec.names) {
        const s = nameSimilarity(subject.name, n);
        if (s > best) {
            best = s;
            bestName = n;
        }
    }
    let dob = 'UNKNOWN';
    if (subject.dateOfBirth && rec.dateOfBirth) {
        if (subject.dateOfBirth === rec.dateOfBirth)
            dob = 'EXACT';
        else if (subject.dateOfBirth.slice(0, 4) === rec.dateOfBirth.slice(0, 4))
            dob = 'YEAR';
        else
            dob = 'MISMATCH';
    }
    let country = 'UNKNOWN';
    if (subject.countries?.length && rec.countries?.length)
        country = subject.countries.some((c) => rec.countries.includes(c)) ? 'MATCH' : 'MISMATCH';
    let score = best * 100;
    if (dob === 'EXACT')
        score = Math.min(100, score + 6);
    if (dob === 'YEAR')
        score = Math.min(100, score + 2);
    if (dob === 'MISMATCH')
        score -= 20;
    if (country === 'MATCH')
        score = Math.min(100, score + 3);
    if (country === 'MISMATCH')
        score -= 5;
    score = Math.max(0, Math.round(score * 10) / 10);
    const strength = score / 100 >= thresholds.strong ? 'STRONG' : score / 100 >= thresholds.possible ? 'POSSIBLE' : score / 100 >= 0.8 ? 'WEAK' : 'NONE';
    return { score, nameScore: Math.round(best * 1000) / 10, bestName, dob, country, strength };
}
//# sourceMappingURL=text-match.js.map