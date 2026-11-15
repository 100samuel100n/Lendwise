import { Condition, evaluate } from './rules';

/**
 * Separate, explainable scoring engines. They are deliberately NOT merged into one opaque number:
 *  - Identity Confidence Score
 *  - Fraud Risk Score
 *  - Credit Risk Score (scorecard)
 * Each returns reasons so decisions can be explained, reviewed by a human and given to the customer where required.
 */

// ---------- Credit risk scorecard (transparent points-based model) ----------
export interface ScorecardBin {
  min?: number;
  max?: number; // exclusive upper bound
  equals?: string | number | boolean;
  in?: (string | number)[];
  points: number;
  reasonCode: string;
  reasonText: string;
}
export interface ScorecardCharacteristic {
  key: string; // fact name, e.g. "dti_post_pct"
  label: string;
  bins: ScorecardBin[];
  missing: { points: number; reasonCode: string; reasonText: string };
}
export interface Scorecard {
  id: string;
  version: string;
  basePoints: number;
  minScore: number;
  maxScore: number;
  characteristics: ScorecardCharacteristic[];
  bands: { minScore: number; band: string; indicativePdPct?: number }[];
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
  adverseReasons: { code: string; text: string; pointsLost: number }[];
  missingFacts: string[];
}

function binMatches(bin: ScorecardBin, v: unknown): boolean {
  if (bin.equals !== undefined) return v === bin.equals;
  if (bin.in) return bin.in.includes(v as string | number);
  if (typeof v !== 'number') return false;
  if (bin.min !== undefined && v < bin.min) return false;
  if (bin.max !== undefined && v >= bin.max) return false;
  return true;
}

export function scoreCard(facts: Record<string, unknown>, card: Scorecard): ScorecardResult {
  let score = card.basePoints;
  const contributions: ScoreContribution[] = [];
  const missingFacts: string[] = [];
  for (const ch of card.characteristics) {
    const v = facts[ch.key];
    const maxPoints = Math.max(...ch.bins.map((b) => b.points), ch.missing.points);
    if (v === undefined || v === null) {
      missingFacts.push(ch.key);
      score += ch.missing.points;
      contributions.push({ key: ch.key, label: ch.label, value: null, points: ch.missing.points, maxPoints, reasonCode: ch.missing.reasonCode, reasonText: ch.missing.reasonText });
      continue;
    }
    const bin = ch.bins.find((b) => binMatches(b, v));
    const pts = bin ? bin.points : ch.missing.points;
    score += pts;
    contributions.push({ key: ch.key, label: ch.label, value: v, points: pts, maxPoints, reasonCode: bin?.reasonCode ?? ch.missing.reasonCode, reasonText: bin?.reasonText ?? ch.missing.reasonText });
  }
  score = Math.min(card.maxScore, Math.max(card.minScore, Math.round(score)));
  const bands = [...card.bands].sort((a, b) => b.minScore - a.minScore);
  const band = bands.find((b) => score >= b.minScore) ?? bands[bands.length - 1];
  const adverseReasons = contributions
    .map((c) => ({ code: c.reasonCode, text: c.reasonText, pointsLost: c.maxPoints - c.points }))
    .filter((r) => r.pointsLost > 0)
    .sort((a, b) => b.pointsLost - a.pointsLost)
    .slice(0, card.adverseReasonCount);
  return { scorecardId: card.id, version: card.version, score, band: band.band, indicativePdPct: band.indicativePdPct, contributions, adverseReasons, missingFacts };
}

// ---------- Identity confidence ----------
export interface IdentitySignals {
  documentInspection?: 'PASS' | 'REVIEW' | 'FAIL' | 'NOT_RUN';
  authoritativeSource?: 'MATCH' | 'PARTIAL' | 'NO_MATCH' | 'UNAVAILABLE' | 'NOT_RUN';
  nameMatch?: number; // 0..1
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
export const DEFAULT_IDENTITY_CONFIG: IdentityConfidenceConfig = {
  weights: { documentInspection: 20, authoritativeSource: 30, nameDob: 15, liveness: 15, address: 10, contact: 5, device: 5 },
  highAtOrAbove: 85,
  mediumAtOrAbove: 60,
};
export interface ScoreComponent { key: string; earned: number; weight: number; note: string }
export interface IdentityConfidenceResult {
  score: number;
  level: 'HIGH' | 'MEDIUM' | 'LOW';
  components: ScoreComponent[];
  blockers: string[];
}

export function identityConfidence(s: IdentitySignals, cfg: IdentityConfidenceConfig = DEFAULT_IDENTITY_CONFIG): IdentityConfidenceResult {
  const w = cfg.weights;
  const comps: ScoreComponent[] = [];
  const blockers: string[] = [];
  const frac = (key: keyof IdentityConfidenceConfig['weights'], f: number, note: string) => comps.push({ key, earned: Math.round(w[key] * f * 10) / 10, weight: w[key], note });

  const di = s.documentInspection ?? 'NOT_RUN';
  frac('documentInspection', di === 'PASS' ? 1 : di === 'REVIEW' ? 0.4 : 0, `Document inspection: ${di}`);
  if (di === 'FAIL') blockers.push('Document inspection failed');

  const as = s.authoritativeSource ?? 'NOT_RUN';
  frac('authoritativeSource', as === 'MATCH' ? 1 : as === 'PARTIAL' ? 0.5 : 0, `Authoritative source: ${as}`);
  if (as === 'NO_MATCH') blockers.push('Authoritative source returned no match');

  const nameF = (s.nameMatch ?? 0) >= 0.95 ? 1 : (s.nameMatch ?? 0) >= 0.85 ? 0.6 : 0;
  frac('nameDob', (nameF + (s.dobMatch ? 1 : 0)) / 2, `Name similarity ${Math.round((s.nameMatch ?? 0) * 100)}%, DOB ${s.dobMatch ? 'matches' : 'does not match / unknown'}`);
  if (s.dobMatch === false) blockers.push('Date of birth mismatch');

  const lv = s.liveness ?? 'NOT_RUN';
  frac('liveness', lv === 'PASS' ? 1 : lv === 'REVIEW' ? 0.4 : 0, `Liveness: ${lv}`);
  if (lv === 'FAIL') blockers.push('Liveness / impersonation check failed');

  const ad = s.address ?? 'NOT_RUN';
  frac('address', ad === 'VERIFIED' ? 1 : ad === 'PENDING' ? 0.3 : 0, `Address: ${ad}`);
  frac('contact', ((s.emailVerified ? 1 : 0) + (s.phoneVerified ? 1 : 0)) / 2, `Email ${s.emailVerified ? '✓' : '✗'} / phone ${s.phoneVerified ? '✓' : '✗'}`);
  frac('device', s.knownDevice ? 1 : 0.3, s.knownDevice ? 'Known device' : 'New device');

  let score = comps.reduce((a, c) => a + c.earned, 0);
  const totalWeight = Object.values(w).reduce((a, b) => a + b, 0);
  score = Math.round((score / totalWeight) * 100);
  if (blockers.length) score = Math.min(score, 30);
  return { score, level: score >= cfg.highAtOrAbove ? 'HIGH' : score >= cfg.mediumAtOrAbove ? 'MEDIUM' : 'LOW', components: comps, blockers };
}

// ---------- Fraud risk ----------
export interface FraudRuleDef {
  id: string;
  label: string;
  weight: number;
  when: Condition;
}
export interface FraudRiskResult {
  score: number;
  band: 'LOW' | 'MEDIUM' | 'HIGH';
  triggered: { id: string; label: string; weight: number }[];
}
export const DEFAULT_FRAUD_RULES: FraudRuleDef[] = [
  { id: 'DUP_IDENTIFIER', label: 'Same national identifier used on other applicant accounts', weight: 40, when: { fact: 'dupIdentifierApplicants', op: 'gt', value: 0 } },
  { id: 'DUP_DEVICE', label: 'Device used by multiple distinct applicants', weight: 25, when: { fact: 'dupDeviceApplicants', op: 'gt', value: 1 } },
  { id: 'DUP_CONTACT', label: 'Email/phone shared with other applicants', weight: 20, when: { fact: 'dupContactApplicants', op: 'gt', value: 0 } },
  { id: 'DUP_ADDRESS_DOB', label: 'Same address + DOB under a different name', weight: 25, when: { fact: 'dupAddressDobDifferentName', op: 'eq', value: true } },
  { id: 'DOC_HASH_REUSE', label: 'Identical document file submitted by another customer', weight: 45, when: { fact: 'documentHashReused', op: 'eq', value: true } },
  { id: 'VELOCITY_DEVICE', label: 'High application velocity from device (24h)', weight: 20, when: { fact: 'appsFromDevice24h', op: 'gte', value: 3 } },
  { id: 'VELOCITY_IP', label: 'High application velocity from IP (24h)', weight: 15, when: { fact: 'appsFromIp24h', op: 'gte', value: 5 } },
  { id: 'ADDRESS_MISMATCH', label: 'Declared address inconsistent with evidence', weight: 20, when: { fact: 'addressMismatchSeverity', op: 'gte', value: 1 } },
  { id: 'INCOME_INCONSISTENT', label: 'Declared income materially above evidenced income', weight: 25, when: { fact: 'incomeOverstatementRatio', op: 'gt', value: 1.25 } },
  { id: 'IMPOSSIBLE_TRAVEL', label: 'Impossible-travel login pattern', weight: 25, when: { fact: 'impossibleTravel', op: 'eq', value: true } },
  { id: 'DISPOSABLE_EMAIL', label: 'Disposable email domain', weight: 10, when: { fact: 'disposableEmail', op: 'eq', value: true } },
  { id: 'VOIP_PHONE', label: 'Virtual/VoIP phone number', weight: 5, when: { fact: 'voipPhone', op: 'eq', value: true } },
  { id: 'FAST_COMPLETION', label: 'Application completed implausibly fast (possible automation)', weight: 15, when: { fact: 'completionSeconds', op: 'lt', value: 90 } },
  { id: 'NEW_ACCOUNT_LARGE', label: 'Very new account requesting high amount', weight: 10, when: { all: [{ fact: 'accountAgeMinutes', op: 'lt', value: 30 }, { fact: 'amountPercentileOfProduct', op: 'gte', value: 90 }] } },
  { id: 'BANK_NAME_MISMATCH', label: 'Payout account holder name does not match applicant', weight: 30, when: { fact: 'bankHolderNameMatch', op: 'lt', value: 0.8 } },
];

export function fraudRisk(facts: Record<string, unknown>, rules: FraudRuleDef[] = DEFAULT_FRAUD_RULES, bands = { medium: 20, high: 50 }): FraudRiskResult {
  const triggered = rules.filter((r) => evaluate(r.when, facts)).map((r) => ({ id: r.id, label: r.label, weight: r.weight }));
  const score = Math.min(100, triggered.reduce((a, t) => a + t.weight, 0));
  return { score, band: score >= bands.high ? 'HIGH' : score >= bands.medium ? 'MEDIUM' : 'LOW', triggered };
}

// ---------- Model monitoring metrics (model governance) ----------
/** Population Stability Index across bins (proportions that each sum to 1). >0.25 typically signals material drift. */
export function psi(expected: number[], actual: number[]): number {
  if (expected.length !== actual.length) throw new Error('bin length mismatch');
  const eps = 1e-6;
  return expected.reduce((s, e, i) => {
    const a = Math.max(actual[i], eps);
    const ee = Math.max(e, eps);
    return s + (a - ee) * Math.log(a / ee);
  }, 0);
}

/** AUC via rank statistic; scores where higher = better credit (label 1 = bad outcome). */
export function auc(scores: number[], badLabels: (0 | 1)[]): number {
  const idx = scores.map((s, i) => ({ s, y: badLabels[i] })).sort((a, b) => a.s - b.s);
  let rankSumBad = 0;
  let nBad = 0;
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1].s === idx[i].s) j++;
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) if (idx[k].y === 1) { rankSumBad += avgRank; nBad++; }
    i = j + 1;
  }
  const nGood = idx.length - nBad;
  if (!nBad || !nGood) return NaN;
  // probability a random bad has LOWER score than a random good
  return 1 - (rankSumBad - (nBad * (nBad + 1)) / 2) / (nBad * nGood);
}
export const gini = (scores: number[], bad: (0 | 1)[]) => 2 * auc(scores, bad) - 1;

export function ks(scores: number[], bad: (0 | 1)[]): number {
  const data = scores.map((s, i) => ({ s, y: bad[i] })).sort((a, b) => a.s - b.s);
  const nBad = data.filter((d) => d.y === 1).length;
  const nGood = data.length - nBad;
  if (!nBad || !nGood) return NaN;
  let cb = 0, cg = 0, max = 0;
  for (const d of data) {
    if (d.y === 1) cb++; else cg++;
    max = Math.max(max, Math.abs(cb / nBad - cg / nGood));
  }
  return max;
}
