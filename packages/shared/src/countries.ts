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

export interface RegionDef { code: string; name: string }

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

const R = (pairs: [string, string][]): RegionDef[] => pairs.map(([code, name]) => ({ code, name }));
const none: RegionDef[] = [];

const US_STATES = R([['AL','Alabama'],['AK','Alaska'],['AZ','Arizona'],['AR','Arkansas'],['CA','California'],['CO','Colorado'],['CT','Connecticut'],['DE','Delaware'],['DC','District of Columbia'],['FL','Florida'],['GA','Georgia'],['HI','Hawaii'],['ID','Idaho'],['IL','Illinois'],['IN','Indiana'],['IA','Iowa'],['KS','Kansas'],['KY','Kentucky'],['LA','Louisiana'],['ME','Maine'],['MD','Maryland'],['MA','Massachusetts'],['MI','Michigan'],['MN','Minnesota'],['MS','Mississippi'],['MO','Missouri'],['MT','Montana'],['NE','Nebraska'],['NV','Nevada'],['NH','New Hampshire'],['NJ','New Jersey'],['NM','New Mexico'],['NY','New York'],['NC','North Carolina'],['ND','North Dakota'],['OH','Ohio'],['OK','Oklahoma'],['OR','Oregon'],['PA','Pennsylvania'],['RI','Rhode Island'],['SC','South Carolina'],['SD','South Dakota'],['TN','Tennessee'],['TX','Texas'],['UT','Utah'],['VT','Vermont'],['VA','Virginia'],['WA','Washington'],['WV','West Virginia'],['WI','Wisconsin'],['WY','Wyoming']]);
const CA_PROVINCES = R([['AB','Alberta'],['BC','British Columbia'],['MB','Manitoba'],['NB','New Brunswick'],['NL','Newfoundland and Labrador'],['NS','Nova Scotia'],['NT','Northwest Territories'],['NU','Nunavut'],['ON','Ontario'],['PE','Prince Edward Island'],['QC','Quebec'],['SK','Saskatchewan'],['YT','Yukon']]);
const GB_NATIONS = R([['ENG','England'],['WLS','Wales'],['SCT','Scotland'],['NIR','Northern Ireland']]);
const AU_STATES = R([['NSW','New South Wales'],['VIC','Victoria'],['QLD','Queensland'],['WA','Western Australia'],['SA','South Australia'],['TAS','Tasmania'],['ACT','Australian Capital Territory'],['NT','Northern Territory']]);
const DE_STATES = R([['BW','Baden-Württemberg'],['BY','Bavaria'],['BE','Berlin'],['BB','Brandenburg'],['HB','Bremen'],['HH','Hamburg'],['HE','Hesse'],['MV','Mecklenburg-Vorpommern'],['NI','Lower Saxony'],['NW','North Rhine-Westphalia'],['RP','Rhineland-Palatinate'],['SL','Saarland'],['SN','Saxony'],['ST','Saxony-Anhalt'],['SH','Schleswig-Holstein'],['TH','Thuringia']]);

const base = {
  aprConvention: 'EU_ANNEX_I' as AprConvention,
  defaultDayCount: 'ACT_365' as DayCount,
  languages: ['en'],
  regionLabel: 'Region',
  regions: none,
  euMember: false,
  gdprLike: false,
  dsrResponseDaysDefault: 30,
  subnationalLicensing: false,
};

const eu = { ...base, euMember: true, gdprLike: true, residencyBlock: 'EU' as const, aprName: 'APRC' as const, defaultDayCount: 'THIRTY_E_360' as DayCount };

export const COUNTRIES: CountryDef[] = [
  { ...base, code: 'US', name: 'United States', group: 'North America', currency: 'USD', locale: 'en-US', callingCode: '+1', timezone: 'America/New_York', regionLabel: 'State', regions: US_STATES, aprName: 'APR', aprConvention: 'US_REG_Z', defaultDayCount: 'THIRTY_360_US', residencyBlock: 'NA', subnationalLicensing: true, dsrResponseDaysDefault: 45,
    idDocuments: ['DRIVING_LICENCE', 'STATE_ID', 'PASSPORT', 'RESIDENCE_PERMIT'],
    identifiers: [
      { type: 'SSN', label: 'Social Security Number', kind: 'SOCIAL_INSURANCE', validator: 'US_SSN', restrictedPurpose: false, collectAt: 'IDENTITY_STEP', note: 'Needed for identity and credit-reporting processes; collect only at the identity stage.' },
      { type: 'ITIN', label: 'Individual Taxpayer Identification Number', kind: 'TAX_ID', validator: 'US_ITIN', restrictedPurpose: false, collectAt: 'IDENTITY_STEP', note: 'Alternative where no SSN applies.' },
    ] },
  { ...base, code: 'CA', name: 'Canada', group: 'North America', currency: 'CAD', locale: 'en-CA', callingCode: '+1', languages: ['en', 'fr'], timezone: 'America/Toronto', regionLabel: 'Province / territory', regions: CA_PROVINCES, aprName: 'APR', residencyBlock: 'NA', subnationalLicensing: true,
    idDocuments: ['DRIVING_LICENCE', 'PROVINCIAL_ID', 'PASSPORT', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'SIN', label: 'Social Insurance Number', kind: 'SOCIAL_INSURANCE', validator: 'CA_SIN', restrictedPurpose: true, collectAt: 'CREDIT_AUTHORIZATION_STEP', note: 'Use is restricted by law; collect only where a documented lawful purpose (e.g. credit bureau identification with consent) applies.' }] },
  { ...base, code: 'GB', name: 'United Kingdom', group: 'United Kingdom', currency: 'GBP', locale: 'en-GB', callingCode: '+44', timezone: 'Europe/London', regionLabel: 'Nation', regions: GB_NATIONS, aprName: 'APR', residencyBlock: 'UK', gdprLike: true, defaultDayCount: 'ACT_365', subnationalLicensing: false,
    idDocuments: ['PASSPORT', 'DRIVING_LICENCE', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'NINO', label: 'National Insurance number', kind: 'SOCIAL_INSURANCE', validator: 'GB_NINO', restrictedPurpose: true, collectAt: 'NEVER_BY_DEFAULT', note: 'Not a proof of identity; do not collect unless a specific lawful need is documented.' }] },
  { ...eu, code: 'DE', name: 'Germany', group: 'Western Europe', currency: 'EUR', locale: 'de-DE', callingCode: '+49', languages: ['de', 'en'], timezone: 'Europe/Berlin', regionLabel: 'Land', regions: DE_STATES,
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'STEUER_ID', label: 'Steueridentifikationsnummer', kind: 'TAX_ID', validator: 'DE_STEUER_ID', restrictedPurpose: true, collectAt: 'NEVER_BY_DEFAULT', note: 'Tax ID has statutory purpose limitation — do not collect for lending unless a lawful basis is confirmed.' }] },
  { ...eu, code: 'FR', name: 'France', group: 'Western Europe', currency: 'EUR', locale: 'fr-FR', callingCode: '+33', languages: ['fr', 'en'], timezone: 'Europe/Paris',
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'NUMERO_FISCAL', label: 'Numéro fiscal', kind: 'TAX_ID', validator: 'FR_SPI', restrictedPurpose: true, collectAt: 'NEVER_BY_DEFAULT' }] },
  { ...eu, code: 'NL', name: 'Netherlands', group: 'Western Europe', currency: 'EUR', locale: 'nl-NL', callingCode: '+31', languages: ['nl', 'en'], timezone: 'Europe/Amsterdam',
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'DRIVING_LICENCE', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'BSN', label: 'Burgerservicenummer', kind: 'NATIONAL_ID', validator: 'NL_BSN', restrictedPurpose: true, collectAt: 'NEVER_BY_DEFAULT', note: 'Legal restrictions on who may process the BSN.' }] },
  { ...eu, code: 'BE', name: 'Belgium', group: 'Western Europe', currency: 'EUR', locale: 'nl-BE', callingCode: '+32', languages: ['nl', 'fr', 'de', 'en'], timezone: 'Europe/Brussels',
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'RRN', label: 'National register number', kind: 'NATIONAL_ID', validator: 'BE_RRN', restrictedPurpose: true, collectAt: 'NEVER_BY_DEFAULT' }] },
  { ...eu, code: 'SE', name: 'Sweden', group: 'Northern Europe', currency: 'SEK', locale: 'sv-SE', callingCode: '+46', languages: ['sv', 'en'], timezone: 'Europe/Stockholm',
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'DRIVING_LICENCE'],
    identifiers: [{ type: 'PERSONNUMMER', label: 'Personnummer', kind: 'NATIONAL_ID', validator: 'SE_PERSONNUMMER', restrictedPurpose: false, collectAt: 'IDENTITY_STEP' }] },
  { ...eu, code: 'DK', name: 'Denmark', group: 'Northern Europe', currency: 'DKK', locale: 'da-DK', callingCode: '+45', languages: ['da', 'en'], timezone: 'Europe/Copenhagen',
    idDocuments: ['PASSPORT', 'DRIVING_LICENCE', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'CPR', label: 'CPR number', kind: 'NATIONAL_ID', validator: 'DK_CPR', restrictedPurpose: true, collectAt: 'IDENTITY_STEP', note: 'Processing restricted by the Danish Data Protection Act — confirm lawful basis.' }] },
  { ...eu, code: 'FI', name: 'Finland', group: 'Northern Europe', currency: 'EUR', locale: 'fi-FI', callingCode: '+358', languages: ['fi', 'sv', 'en'], timezone: 'Europe/Helsinki',
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'DRIVING_LICENCE'],
    identifiers: [{ type: 'HETU', label: 'Henkilötunnus', kind: 'NATIONAL_ID', validator: 'FI_HETU', restrictedPurpose: true, collectAt: 'IDENTITY_STEP', note: 'Statutory conditions for processing apply.' }] },
  { ...eu, code: 'ES', name: 'Spain', group: 'Southern Europe', currency: 'EUR', locale: 'es-ES', callingCode: '+34', languages: ['es', 'en'], timezone: 'Europe/Madrid',
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'DNI_NIE', label: 'DNI / NIE', kind: 'NATIONAL_ID', validator: 'ES_DNI_NIE', restrictedPurpose: false, collectAt: 'IDENTITY_STEP' }] },
  { ...eu, code: 'IT', name: 'Italy', group: 'Southern Europe', currency: 'EUR', locale: 'it-IT', callingCode: '+39', languages: ['it', 'en'], timezone: 'Europe/Rome',
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'DRIVING_LICENCE', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'CODICE_FISCALE', label: 'Codice fiscale', kind: 'TAX_ID', validator: 'IT_CF', restrictedPurpose: false, collectAt: 'IDENTITY_STEP' }] },
  { ...eu, code: 'PT', name: 'Portugal', group: 'Southern Europe', currency: 'EUR', locale: 'pt-PT', callingCode: '+351', languages: ['pt', 'en'], timezone: 'Europe/Lisbon',
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'NIF', label: 'Número de Identificação Fiscal', kind: 'TAX_ID', validator: 'PT_NIF', restrictedPurpose: false, collectAt: 'IDENTITY_STEP' }] },
  { ...base, code: 'AU', name: 'Australia', group: 'Other developed markets', currency: 'AUD', locale: 'en-AU', callingCode: '+61', timezone: 'Australia/Sydney', regionLabel: 'State / territory', regions: AU_STATES, aprName: 'Comparison rate', residencyBlock: 'APAC', gdprLike: false, subnationalLicensing: false,
    idDocuments: ['PASSPORT', 'DRIVING_LICENCE', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'TFN', label: 'Tax File Number', kind: 'TAX_ID', validator: 'AU_TFN', restrictedPurpose: true, collectAt: 'NEVER_BY_DEFAULT', note: 'Collection and use of TFNs is restricted by law — do not collect for lending unless a permitted purpose applies.' }] },
  { ...base, code: 'NZ', name: 'New Zealand', group: 'Other developed markets', currency: 'NZD', locale: 'en-NZ', callingCode: '+64', timezone: 'Pacific/Auckland', aprName: 'Effective annual rate', residencyBlock: 'APAC',
    idDocuments: ['PASSPORT', 'DRIVING_LICENCE', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'IRD', label: 'IRD number', kind: 'TAX_ID', validator: 'NZ_IRD', restrictedPurpose: true, collectAt: 'NEVER_BY_DEFAULT' }] },
  { ...base, code: 'CH', name: 'Switzerland', group: 'Other developed markets', currency: 'CHF', locale: 'de-CH', callingCode: '+41', languages: ['de', 'fr', 'it', 'en'], timezone: 'Europe/Zurich', aprName: 'Effective annual rate', residencyBlock: 'CH_NO', gdprLike: true,
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'AHV', label: 'AHV/AVS number', kind: 'SOCIAL_INSURANCE', validator: 'CH_AHV', restrictedPurpose: true, collectAt: 'NEVER_BY_DEFAULT', note: 'Systematic use restricted by law.' }] },
  { ...base, code: 'NO', name: 'Norway', group: 'Other developed markets', currency: 'NOK', locale: 'nb-NO', callingCode: '+47', languages: ['nb', 'en'], timezone: 'Europe/Oslo', aprName: 'Effective annual rate', residencyBlock: 'CH_NO', gdprLike: true,
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'DRIVING_LICENCE'],
    identifiers: [{ type: 'FNR', label: 'Fødselsnummer', kind: 'NATIONAL_ID', validator: 'NO_FNR', restrictedPurpose: true, collectAt: 'IDENTITY_STEP' }] },
  // Recommended additions
  { ...eu, code: 'IE', name: 'Ireland', group: 'Other developed markets', recommendedAddition: true, currency: 'EUR', locale: 'en-IE', callingCode: '+353', timezone: 'Europe/Dublin', defaultDayCount: 'ACT_365',
    idDocuments: ['PASSPORT', 'DRIVING_LICENCE', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'PPSN', label: 'Personal Public Service Number', kind: 'SOCIAL_INSURANCE', validator: 'IE_PPSN', restrictedPurpose: true, collectAt: 'NEVER_BY_DEFAULT' }] },
  { ...eu, code: 'AT', name: 'Austria', group: 'Other developed markets', recommendedAddition: true, currency: 'EUR', locale: 'de-AT', callingCode: '+43', languages: ['de', 'en'], timezone: 'Europe/Vienna',
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'DRIVING_LICENCE', 'RESIDENCE_PERMIT'], identifiers: [] },
  { ...eu, code: 'LU', name: 'Luxembourg', group: 'Other developed markets', recommendedAddition: true, currency: 'EUR', locale: 'fr-LU', callingCode: '+352', languages: ['fr', 'de', 'en'], timezone: 'Europe/Luxembourg',
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'MATRICULE', label: 'National identification number (matricule)', kind: 'NATIONAL_ID', validator: 'LU_NIN', restrictedPurpose: true, collectAt: 'NEVER_BY_DEFAULT' }] },
  { ...base, code: 'SG', name: 'Singapore', group: 'Other developed markets', recommendedAddition: true, currency: 'SGD', locale: 'en-SG', callingCode: '+65', timezone: 'Asia/Singapore', aprName: 'Effective annual rate', residencyBlock: 'APAC',
    idDocuments: ['NATIONAL_ID_CARD', 'PASSPORT', 'RESIDENCE_PERMIT'],
    identifiers: [{ type: 'NRIC_FIN', label: 'NRIC / FIN', kind: 'NATIONAL_ID', validator: 'SG_NRIC', restrictedPurpose: true, collectAt: 'NEVER_BY_DEFAULT', note: 'Collection of NRIC numbers is restricted by regulator guidance — prefer alternatives.' }] },
  { ...base, code: 'JP', name: 'Japan', group: 'Other developed markets', recommendedAddition: true, currency: 'JPY', locale: 'ja-JP', callingCode: '+81', languages: ['ja', 'en'], timezone: 'Asia/Tokyo', aprName: 'Effective annual rate', residencyBlock: 'APAC',
    idDocuments: ['DRIVING_LICENCE', 'PASSPORT', 'RESIDENCE_PERMIT'], identifiers: [] },
];

export const COUNTRY_BY_CODE = Object.fromEntries(COUNTRIES.map((c) => [c.code, c])) as Record<string, CountryDef>;
export const COUNTRY_GROUPS = ['North America', 'United Kingdom', 'Western Europe', 'Northern Europe', 'Southern Europe', 'Other developed markets'] as const;

/**
 * Eurozone ≠ one lending jurisdiction. EU-level instruments (e.g. consumer credit / mortgage credit directives, GDPR,
 * AML rules) sit alongside national lending, licensing, supervisory and consumer-protection regimes. Each EU country
 * is therefore a separate market with its own compliance configuration and activation.
 */
export const EU_COUNTRIES = COUNTRIES.filter((c) => c.euMember).map((c) => c.code);

/** Slim, serialisable country record for dropdowns and client-side display. Always available — no network or database needed. */
export interface CountryMeta { code: string; name: string; group: CountryDef['group']; currency: string; callingCode: string; regionLabel: string; regions: RegionDef[]; languages: string[]; aprName: CountryDef['aprName'] }
export const COUNTRY_META: CountryMeta[] = COUNTRIES.map((c) => ({ code: c.code, name: c.name, group: c.group, currency: c.currency, callingCode: c.callingCode, regionLabel: c.regionLabel, regions: c.regions, languages: c.languages, aprName: c.aprName }));
