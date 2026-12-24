"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.documentRequirements = documentRequirements;
const engine_1 = require("@lending/engine");
/** Dynamic document requirements: product rules evaluated against the applicant's facts (no hard-coded per-country if/else). */
function documentRequirements(cfg, facts, identity) {
    const out = [
        { kind: 'GOVERNMENT_ID_FRONT', reason: 'To verify your identity', optional: false },
        { kind: 'GOVERNMENT_ID_BACK', reason: 'To verify your identity (cards with a back side)', optional: true },
    ];
    if (identity.requireSelfie)
        out.push({ kind: 'SELFIE_LIVENESS', reason: 'To confirm the ID belongs to you', optional: false });
    if (identity.requireProofOfAddress)
        out.push({ kind: 'PROOF_OF_ADDRESS', reason: 'To verify where you live', optional: false });
    for (const r of cfg.requiredDocuments ?? []) {
        if (r.when && (!(0, engine_1.isCondition)(r.when) || !(0, engine_1.evaluate)(r.when, facts)))
            continue;
        out.push({ kind: r.kind, reason: r.reason, optional: r.optional });
    }
    const seen = new Set();
    return out.filter((r) => (seen.has(r.kind) ? false : (seen.add(r.kind), true)));
}
//# sourceMappingURL=requirements.js.map