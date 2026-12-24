import type { AprConvention, DayCount } from '@lending/engine';
import type { IdentifierValidatorKey } from './identifiers';
/**
 * STARTING TEMPLATES ONLY. Every country/region/product combination is seeded DISABLED. Nothing here is legal advice;
 * lending permissions, rate/fee caps, retention, disclosures and collections rules must be established and signed off
 * by qualified local counsel/compliance and entered through the Regulatory Configuration module before activation.
 */
export type IdDocumentType = 'PASSPORT' | 'NATIONAL_ID_CARD' | 'DRIVING_LICENCE' | 'RESIDENCE_PERMIT' | 'STATE_ID' | 'PROVINCIAL_ID';
export type IdentifierKind = 'TAX_ID' | 'NATIONAL_ID' | 'SOCIAL_INSURANCE';
export interface IdentifierDef {
    type: string;
    label: string;
    kind: IdentifierKind;
    validator: IdentifierValidatorKey;
    /** true ⇒ law or regulator limits use of this number; collect ONLY if compliance enables a documented lawful basis */
    restrictedPurpose: boolean;
    /** Stage at which it may be requested */
    collectAt: 'IDENTITY_STEP' | 'CREDIT_AUTHORIZATION_STEP' | 'NEVER_BY_DEFAULT';
    note?: string;
}
export interface RegionDef {
    code: string;
    name: string;
}
export interface CountryDef {
    code: string;
    name: string;
    group: 'North America' | 'United Kingdom' | 'Western Europe' | 'Northern Europe' | 'Southern Europe' | 'Other developed markets';
    recommendedAddition?: boolean;
    currency: string;
    locale: string;
    callingCode: string;
    languages: string[];
    timezone: string;
    regionLabel: string;
    regions: RegionDef[];
    aprName: 'APR' | 'APRC' | 'Comparison rate' | 'Effective annual rate';
    aprConvention: AprConvention;
    defaultDayCount: DayCount;
    idDocuments: IdDocumentType[];
    identifiers: IdentifierDef[];
    residencyBlock: 'NA' | 'UK' | 'EU' | 'APAC' | 'CH_NO';
    euMember: boolean;
    gdprLike: boolean;
    /** Default Data-Subject-Request response window in days (starting point, confirm with counsel) */
    dsrResponseDaysDefault: number;
    /** Lending is regulated sub-nationally (state / province licensing) */
    subnationalLicensing: boolean;
}
export declare const COUNTRIES: CountryDef[];
export declare const COUNTRY_BY_CODE: Record<string, CountryDef>;
export declare const COUNTRY_GROUPS: readonly ["North America", "United Kingdom", "Western Europe", "Northern Europe", "Southern Europe", "Other developed markets"];
/**
 * Eurozone ≠ one lending jurisdiction. EU-level instruments (e.g. consumer credit / mortgage credit directives, GDPR,
 * AML rules) sit alongside national lending, licensing, supervisory and consumer-protection regimes. Each EU country
 * is therefore a separate market with its own compliance configuration and activation.
 */
export declare const EU_COUNTRIES: string[];
/** Slim, serialisable country record for dropdowns and client-side display. Always available — no network or database needed. */
export interface CountryMeta {
    code: string;
    name: string;
    group: CountryDef['group'];
    currency: string;
    callingCode: string;
    regionLabel: string;
    regions: RegionDef[];
    languages: string[];
    aprName: CountryDef['aprName'];
}
export declare const COUNTRY_META: CountryMeta[];
