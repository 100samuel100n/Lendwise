export declare function mrzCheckDigit(s: string): number;
export interface MrzResult {
    format: 'TD3' | 'TD1';
    documentCode: string;
    issuingState: string;
    surname: string;
    givenNames: string;
    documentNumber: string;
    nationality: string;
    dateOfBirth: string | null;
    sex: string;
    expiryDate: string | null;
    checks: {
        documentNumber: boolean;
        dateOfBirth: boolean;
        expiry: boolean;
        composite: boolean;
    };
    valid: boolean;
}
export declare function parseMrz(lines: string[], nowYear?: number): MrzResult | null;
