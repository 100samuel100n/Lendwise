import { daysBetween } from './dates';
import { parseMrz } from './mrz';
import { nameSimilarity } from './text-match';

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
  imageQuality?: { blurScore?: number; glareDetected?: boolean; cornersVisible?: boolean };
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

export function inspectIdentityDocument(doc: DocumentFacts, declared: DeclaredIdentity, rules: InspectionRules, today: string): InspectionResult {
  const checks: InspectionCheck[] = [];
  const add = (key: string, passed: boolean, severity: InspectionCheck['severity'], detail: string) => checks.push({ key, passed, severity: passed ? 'INFO' : severity, detail });

  add('type_accepted', rules.acceptedTypes.includes(doc.documentType), 'FAIL', `Document type ${doc.documentType} ${rules.acceptedTypes.includes(doc.documentType) ? 'is' : 'is not'} accepted for this market`);
  if (doc.expiryDate) {
    const remaining = daysBetween(today, doc.expiryDate);
    add('not_expired', remaining >= 0, 'FAIL', remaining >= 0 ? `Valid for ${remaining} more days` : `Expired ${-remaining} days ago`);
    if (remaining >= 0) add('validity_window', remaining >= rules.minValidityDaysRemaining, 'REVIEW', `Remaining validity ${remaining}d (minimum ${rules.minValidityDaysRemaining}d)`);
  } else add('expiry_present', false, 'REVIEW', 'No expiry date extracted');

  let sim: number | undefined;
  if (doc.extractedFirstName && doc.extractedLastName) {
    sim = nameSimilarity(`${doc.extractedFirstName} ${doc.extractedLastName}`, `${declared.firstName} ${declared.lastName}`);
    add('name_match', sim >= rules.minNameSimilarity, sim >= 0.7 ? 'REVIEW' : 'FAIL', `Name similarity ${(sim * 100).toFixed(0)}%`);
  } else add('name_extracted', false, 'REVIEW', 'Name could not be extracted');

  let dobOk: boolean | undefined;
  if (doc.extractedDateOfBirth) {
    dobOk = doc.extractedDateOfBirth === declared.dateOfBirth;
    add('dob_match', dobOk, 'FAIL', dobOk ? 'Date of birth matches' : 'Date of birth differs from declared');
  } else add('dob_extracted', false, 'REVIEW', 'Date of birth could not be extracted');

  const age = Math.floor(daysBetween(declared.dateOfBirth, today) / 365.2425);
  add('minimum_age', age >= rules.minAgeYears, 'FAIL', `Declared age ${age} (minimum ${rules.minAgeYears})`);

  if (doc.mrzLines) {
    const mrz = parseMrz(doc.mrzLines);
    if (!mrz) add('mrz_parse', false, 'REVIEW', 'MRZ present but unreadable');
    else {
      add('mrz_checksums', mrz.valid, 'FAIL', mrz.valid ? 'All MRZ check digits valid' : `MRZ check digits invalid: ${Object.entries(mrz.checks).filter(([, v]) => !v).map(([k]) => k).join(', ')}`);
      if (doc.extractedDateOfBirth && mrz.dateOfBirth) add('mrz_vs_visual_dob', mrz.dateOfBirth === doc.extractedDateOfBirth, 'FAIL', 'MRZ date of birth vs visual zone');
      if (doc.expiryDate && mrz.expiryDate) add('mrz_vs_visual_expiry', mrz.expiryDate === doc.expiryDate, 'FAIL', 'MRZ expiry vs visual zone');
      if (doc.extractedLastName) add('mrz_vs_visual_surname', nameSimilarity(mrz.surname, doc.extractedLastName) >= 0.9, 'REVIEW', 'MRZ surname vs visual zone');
    }
  }
  if (doc.editingSoftwareTraceDetected) add('no_edit_traces', false, 'REVIEW', 'Image metadata indicates editing software');
  if (doc.fileMimeMatchesExtension === false) add('mime_consistent', false, 'FAIL', 'File content type does not match its extension');
  if (doc.imageQuality) {
    if (doc.imageQuality.glareDetected) add('no_glare', false, 'REVIEW', 'Glare obscures part of the document');
    if (doc.imageQuality.cornersVisible === false) add('corners_visible', false, 'REVIEW', 'Document corners not fully visible');
    if ((doc.imageQuality.blurScore ?? 1) < 0.3) add('sharp_enough', false, 'REVIEW', 'Image too blurry');
  }
  const result = checks.some((c) => !c.passed && c.severity === 'FAIL') ? 'FAIL' : checks.some((c) => !c.passed) ? 'REVIEW' : 'PASS';
  return { result, authoritative: false, checks, nameSimilarity: sim, dobMatches: dobOk };
}
