import { evaluate, isCondition } from '@lending/engine';
import type { ProductConfig } from '@lending/shared';

export interface Requirement { kind: string; reason: string; optional: boolean }

/** Dynamic document requirements: product rules evaluated against the applicant's facts (no hard-coded per-country if/else). */
export function documentRequirements(cfg: ProductConfig, facts: Record<string, unknown>, identity: { requireProofOfAddress?: boolean; requireSelfie?: boolean }): Requirement[] {
  const out: Requirement[] = [
    { kind: 'GOVERNMENT_ID_FRONT', reason: 'To verify your identity', optional: false },
    { kind: 'GOVERNMENT_ID_BACK', reason: 'To verify your identity (cards with a back side)', optional: true },
  ];
  // the facial check is mandatory for every application (after the customer has consented to it)
  out.push({ kind: 'SELFIE_LIVENESS', reason: 'To confirm the ID belongs to you', optional: false });
  if (identity.requireProofOfAddress) out.push({ kind: 'PROOF_OF_ADDRESS', reason: 'To verify where you live', optional: false });
  for (const r of cfg.requiredDocuments ?? []) {
    if (r.when && (!isCondition(r.when) || !evaluate(r.when, facts))) continue;
    out.push({ kind: r.kind, reason: r.reason, optional: r.optional });
  }
  const seen = new Set<string>();
  return out.filter((r) => (seen.has(r.kind) ? false : (seen.add(r.kind), true)));
}