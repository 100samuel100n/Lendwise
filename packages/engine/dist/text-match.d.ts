export declare function normalizeName(s: string): string;
export declare function jaro(a: string, b: string): number;
export declare function jaroWinkler(a: string, b: string, p?: number): number;
export declare function levenshtein(a: string, b: string): number;
/** 0..1 similarity robust to token order, middle names and initials. */
export declare function nameSimilarity(a: string, b: string): number;
export interface ScreeningSubject {
    name: string;
    dateOfBirth?: string;
    countries?: string[];
}
export interface WatchlistRecord {
    names: string[];
    dateOfBirth?: string;
    countries?: string[];
}
export interface ScreeningMatch {
    score: number;
    nameScore: number;
    bestName: string;
    dob: 'EXACT' | 'YEAR' | 'MISMATCH' | 'UNKNOWN';
    country: 'MATCH' | 'MISMATCH' | 'UNKNOWN';
    strength: 'STRONG' | 'POSSIBLE' | 'WEAK' | 'NONE';
}
/**
 * Produces an alert for HUMAN REVIEW. A hit is never an automatic rejection:
 * sanctions/PEP/AML outcomes follow documented, risk-based escalation.
 */
export declare function screenSubject(subject: ScreeningSubject, rec: WatchlistRecord, thresholds?: {
    possible: number;
    strong: number;
}): ScreeningMatch;
