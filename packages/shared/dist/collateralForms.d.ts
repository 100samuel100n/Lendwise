/**
 * What a customer must declare, and photograph, for each type of pledged asset.
 * Used by the portal form AND validated on the API, so the two never drift apart.
 * Evidence is stored in details.evidence as [{ key, documentId }] where key is a shot/document key below.
 */
export type CField = {
    name: string;
    label: string;
    type?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'money';
    required?: boolean;
    options?: string[];
    hint?: string;
    placeholder?: string;
};
export type CEvidence = {
    key: string;
    label: string;
    hint?: string;
    required: boolean;
    kind: 'COLLATERAL_PHOTO' | 'COLLATERAL_DOCUMENT';
};
export interface CollateralForm {
    label: string;
    blurb: string;
    fields: CField[];
    evidence: CEvidence[];
}
export declare const COLLATERAL_FORMS: Record<string, CollateralForm>;
/** Returns human-readable problems; an empty list means the declaration is complete. */
export declare function checkCollateralDeclaration(type: string, details: Record<string, any> | undefined): string[];
