/**
 * Country-specific identifier validation. FORMAT/CHECKSUM validation only — this proves an identifier is
 * well-formed, NOT that it belongs to the applicant. Authoritative verification needs an authoritative source.
 */
export type IdentifierValidatorKey = 'US_SSN' | 'US_ITIN' | 'CA_SIN' | 'GB_NINO' | 'DE_STEUER_ID' | 'FR_SPI' | 'NL_BSN' | 'BE_RRN' | 'SE_PERSONNUMMER' | 'DK_CPR' | 'FI_HETU' | 'ES_DNI_NIE' | 'IT_CF' | 'PT_NIF' | 'AU_TFN' | 'NZ_IRD' | 'CH_AHV' | 'NO_FNR' | 'IE_PPSN' | 'LU_NIN' | 'SG_NRIC' | 'PASSPORT_GENERIC' | 'GENERIC_ALNUM';
export interface IdentifierCheck {
    valid: boolean;
    normalized: string;
    checksumVerified: boolean;
    reason?: string;
}
export declare function normalizeIdentifier(raw: string): string;
export declare function validateIdentifier(validator: IdentifierValidatorKey, raw: string): IdentifierCheck;
/** Mask for admin/UI display, e.g. •••••4821. Never log or return the clear value elsewhere. */
export declare function maskIdentifier(normalized: string, visible?: number): string;
