import { Condition } from './rules';
/**
 * Separate, explainable scoring engines. They are deliberately NOT merged into one opaque number:
 *  - Identity Confidence Score
 *  - Fraud Risk Score
 *  - Credit Risk Score (scorecard)
 * Each returns reasons so decisions can be explained, reviewed by a human and given to the customer where required.
 */
export interface ScorecardBin {
    min?: number;
    max?: number;
    equals?: string | number | boolean;
    in?: (string | number)[];
    points: number;
    reasonCode: string;
    reasonText: string;
}
export interface ScorecardCharacteristic {
    key: string;
    label: string;
    bins: ScorecardBin[];
    missing: {
        points: number;
        reasonCode: string;
        reasonText: string;
    };
}
export interface Scorecard {
    id: string;
    version: string;
    basePoints: number;
    minScore: number;
    maxScore: number;
    characteristics: ScorecardCharacteristic[];
    bands: {
        minScore: number;
        band: string;
        indicativePdPct?: number;
    }[];
    adverseReasonCount: number;
}
export interface ScoreContribution {
    key: string;
    label: string;
    value: unknown;
    points: number;
    maxPoints: number;
    reasonCode: string;
    reasonText: string;
}
export interface ScorecardResult {
    scorecardId: string;
    version: string;
    score: number;
    band: string;
    indicativePdPct?: number;
    contributions: ScoreContribution[];
    adverseReasons: {
        code: string;
        text: string;
        pointsLost: number;
    }[];
    missingFacts: string[];
}
export declare function scoreCard(facts: Record<string, unknown>, card: Scorecard): ScorecardResult;
export interface IdentitySignals {
    documentInspection?: 'PASS' | 'REVIEW' | 'FAIL' | 'NOT_RUN';
    authoritativeSource?: 'MATCH' | 'PARTIAL' | 'NO_MATCH' | 'UNAVAILABLE' | 'NOT_RUN';
    nameMatch?: number;
    dobMatch?: boolean;
    liveness?: 'PASS' | 'REVIEW' | 'FAIL' | 'NOT_RUN';
    address?: 'VERIFIED' | 'PENDING' | 'FAILED' | 'NOT_RUN';
    emailVerified?: boolean;
    phoneVerified?: boolean;
    knownDevice?: boolean;
}
export interface IdentityConfidenceConfig {
    weights: Record<'documentInspection' | 'authoritativeSource' | 'nameDob' | 'liveness' | 'address' | 'contact' | 'device', number>;
    highAtOrAbove: number;
    mediumAtOrAbove: number;
}
export declare const DEFAULT_IDENTITY_CONFIG: IdentityConfidenceConfig;
export interface ScoreComponent {
    key: string;
    earned: number;
    weight: number;
    note: string;
}
export interface IdentityConfidenceResult {
    score: number;
    level: 'HIGH' | 'MEDIUM' | 'LOW';
    components: ScoreComponent[];
    blockers: string[];
}
export declare function identityConfidence(s: IdentitySignals, cfg?: IdentityConfidenceConfig): IdentityConfidenceResult;
export interface FraudRuleDef {
    id: string;
    label: string;
    weight: number;
    when: Condition;
}
export interface FraudRiskResult {
    score: number;
    band: 'LOW' | 'MEDIUM' | 'HIGH';
    triggered: {
        id: string;
        label: string;
        weight: number;
    }[];
}
export declare const DEFAULT_FRAUD_RULES: FraudRuleDef[];
export declare function fraudRisk(facts: Record<string, unknown>, rules?: FraudRuleDef[], bands?: {
    medium: number;
    high: number;
}): FraudRiskResult;
/** Population Stability Index across bins (proportions that each sum to 1). >0.25 typically signals material drift. */
export declare function psi(expected: number[], actual: number[]): number;
/** AUC via rank statistic; scores where higher = better credit (label 1 = bad outcome). */
export declare function auc(scores: number[], badLabels: (0 | 1)[]): number;
export declare const gini: (scores: number[], bad: (0 | 1)[]) => number;
export declare function ks(scores: number[], bad: (0 | 1)[]): number;
