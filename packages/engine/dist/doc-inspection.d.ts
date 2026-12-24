/**
 * DOCUMENT INSPECTION ≠ AUTHORITATIVE IDENTITY VERIFICATION.
 * Inspection checks internal consistency, validity and signs of manipulation. It cannot prove that a document
 * was genuinely issued to this person by the issuing authority. Results are always flagged authoritative:false.
 */
export interface DocumentFacts {
    documentType: string;
    issuingCountry: string;
    expiryDate?: string;
    issueDate?: string;
    extractedFirstName?: string;
    extractedLastName?: string;
    extractedDateOfBirth?: string;
    mrzLines?: string[];
    fileSha256?: string;
    imageQuality?: {
        blurScore?: number;
        glareDetected?: boolean;
        cornersVisible?: boolean;
    };
    editingSoftwareTraceDetected?: boolean;
    fileMimeMatchesExtension?: boolean;
}
export interface DeclaredIdentity {
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    residenceCountry: string;
}
export interface InspectionRules {
    acceptedTypes: string[];
    minValidityDaysRemaining: number;
    minNameSimilarity: number;
    minAgeYears: number;
}
export interface InspectionCheck {
    key: string;
    passed: boolean;
    severity: 'INFO' | 'REVIEW' | 'FAIL';
    detail: string;
}
export interface InspectionResult {
    result: 'PASS' | 'REVIEW' | 'FAIL';
    authoritative: false;
    checks: InspectionCheck[];
    nameSimilarity?: number;
    dobMatches?: boolean;
}
export declare function inspectIdentityDocument(doc: DocumentFacts, declared: DeclaredIdentity, rules: InspectionRules, today: string): InspectionResult;
