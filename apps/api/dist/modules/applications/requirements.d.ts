import type { ProductConfig } from '@lending/shared';
export interface Requirement {
    kind: string;
    reason: string;
    optional: boolean;
}
/** Dynamic document requirements: product rules evaluated against the applicant's facts (no hard-coded per-country if/else). */
export declare function documentRequirements(cfg: ProductConfig, facts: Record<string, unknown>, identity: {
    requireProofOfAddress?: boolean;
    requireSelfie?: boolean;
}): Requirement[];
