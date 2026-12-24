import type { FieldDef } from '@lending/ui';

export const EMPLOYMENT_OPTIONS = [['EMPLOYED', 'Employed'], ['SELF_EMPLOYED', 'Self-employed'], ['BUSINESS_OWNER', 'Business owner'], ['RETIRED', 'Retired'], ['UNEMPLOYED', 'Not currently employed'], ['STUDENT', 'Student'], ['OTHER', 'Other']].map(([value, label]) => ({ value, label }));

export const personalFields = (countries: { value: string; label: string }[], country: string): FieldDef[] => [
  { name: 'legalFirstName', label: 'Legal first name', required: true, autoComplete: 'given-name', maxLength: 80 },
  { name: 'middleName', label: 'Middle name(s)', autoComplete: 'additional-name', maxLength: 80 },
  { name: 'legalLastName', label: 'Legal last name', required: true, autoComplete: 'family-name', maxLength: 80, hint: 'Exactly as shown on your identity document' },
  { name: 'dateOfBirth', label: 'Date of birth', type: 'date', required: true, autoComplete: 'bday', dates: 'past' },
  { name: 'countryOfBirth', label: 'Country of birth', type: 'select', options: countries },
  { name: 'citizenship', label: 'Citizenship', type: 'select', options: countries, hint: 'Used for compliance checks' },
  { name: 'residentialStatus', label: 'Residency status', type: 'select', required: true, options: [{ value: 'CITIZEN', label: 'Citizen' }, { value: 'PERMANENT_RESIDENT', label: 'Permanent resident' }, { value: 'TEMPORARY_RESIDENT', label: 'Temporary resident' }, { value: 'OTHER', label: 'Other' }] },
  { name: 'maritalStatus', label: 'Marital status (optional)', type: 'select', options: ['SINGLE', 'MARRIED', 'PARTNERED', 'DIVORCED', 'WIDOWED', 'OTHER'].map((v) => ({ value: v, label: v.toLowerCase() })), hint: 'Only used where it affects affordability rules' },
  { name: 'alternativePhone', label: 'Alternative phone (optional)', type: 'tel', rule: 'phone' },
];

export const addressFields = (prefix: string, regionLabel: string, regions: { code: string; name: string }[]): FieldDef[] => [
  { name: `${prefix}.line1`, label: 'Address line 1', required: true, autoComplete: 'address-line1', span: 2 },
  { name: `${prefix}.line2`, label: 'Address line 2', autoComplete: 'address-line2', span: 2 },
  { name: `${prefix}.city`, label: 'City / town', required: true, autoComplete: 'address-level2' },
  regions.length ? { name: `${prefix}.region`, label: regionLabel, type: 'select', required: true, options: regions.map((r) => ({ value: r.code, label: r.name })) } : { name: `${prefix}.region`, label: `${regionLabel} (optional)` },
  { name: `${prefix}.postalCode`, label: 'Postal code', required: true, autoComplete: 'postal-code', maxLength: 12 },
];

export const residencyExtra: FieldDef[] = [
  { name: 'residentSince', label: 'Living at this address since', type: 'date', required: true, dates: 'past' },
  { name: 'tenure', label: 'Housing', type: 'select', options: [['OWNER', 'Own outright'], ['MORTGAGED', 'Own with a mortgage'], ['RENTING', 'Renting'], ['LIVING_WITH_FAMILY', 'Living with family'], ['OTHER', 'Other']].map(([value, label]) => ({ value, label })) },
];

export const employmentFields = (): FieldDef[] => {
  const paid = (v: any) => ['EMPLOYED'].includes(v.status);
  const own = (v: any) => ['SELF_EMPLOYED', 'BUSINESS_OWNER'].includes(v.status);
  return [
    { name: 'status', label: 'Employment status', type: 'select', required: true, options: EMPLOYMENT_OPTIONS },
    { name: 'employmentType', label: 'Contract', type: 'select', show: (v) => paid(v), options: [['FULL_TIME', 'Full-time'], ['PART_TIME', 'Part-time'], ['CONTRACT', 'Fixed-term contract'], ['TEMPORARY', 'Temporary'], ['ZERO_HOURS', 'Zero-hours / casual']].map(([value, label]) => ({ value, label })) },
    { name: 'employerName', label: 'Employer', show: paid, required: true, rule: 'businessName' }, { name: 'jobTitle', label: 'Job title', show: paid, rule: 'businessName' }, { name: 'industry', label: 'Industry', show: (v) => paid(v) || own(v), rule: 'businessName' }, { name: 'startDate', label: 'Start date', type: 'date', show: paid, dates: 'past' },
    { name: 'netMonthlyIncomeMinor', label: 'Take-home pay per month', type: 'money', show: paid, required: true, hint: 'After tax and deductions' },
    { name: 'grossAnnualIncomeMinor', label: 'Gross annual income', type: 'money', show: paid, hint: 'Before tax' },
    { name: 'additionalIncomeMinor', label: 'Other monthly income (optional)', type: 'money', show: (v) => paid(v) || own(v) },
    { name: 'selfEmployed.businessName', label: 'Business name', show: own, required: true, span: 2, rule: 'businessName' }, { name: 'selfEmployed.registrationNumber', label: 'Registration number', show: own, rule: 'alnumId' }, { name: 'selfEmployed.tradingSince', label: 'Trading since', type: 'date', show: own, required: true, dates: 'past' },
    { name: 'selfEmployed.ownershipPct', label: 'Ownership (%)', type: 'number', min: 0, max: 100, show: own, required: true, rule: 'percent' }, { name: 'selfEmployed.annualRevenueMinor', label: 'Annual revenue', type: 'money', show: own, required: true }, { name: 'selfEmployed.annualExpensesMinor', label: 'Annual business expenses', type: 'money', show: own, required: true },
    { name: 'retirementIncomeMinor', label: 'Pension income per month', type: 'money', show: (v) => v.status === 'RETIRED', required: true },
  ];
};

export const expenseFields: FieldDef[] = [
  { name: 'housingMinor', label: 'Housing (rent / mortgage)', type: 'money', required: true }, { name: 'utilitiesMinor', label: 'Utilities & bills', type: 'money', required: true },
  { name: 'transportMinor', label: 'Transport', type: 'money', required: true }, { name: 'foodMinor', label: 'Food & groceries', type: 'money', required: true },
  { name: 'insuranceMinor', label: 'Insurance', type: 'money', required: true }, { name: 'childcareMinor', label: 'Childcare (optional)', type: 'money' },
  { name: 'otherCommitmentsMinor', label: 'Other regular commitments', type: 'money', required: true, hint: 'Subscriptions, maintenance payments, etc. Do not repeat debts listed below.' },
];

export const complianceFields: FieldDef[] = [
  { name: 'pepDeclaration', label: 'Are you, or a close family member or associate, a politically exposed person?', type: 'select', required: true, span: 2, options: [{ value: 'NO', label: 'No' }, { value: 'YES_SELF', label: 'Yes — I hold or held a prominent public function' }, { value: 'YES_RELATIVE_OR_ASSOCIATE', label: 'Yes — a relative or close associate does' }], hint: 'Answering yes does not mean we cannot lend; it requires an additional check.' },
  { name: 'pepDetails', label: 'Details', type: 'textarea', show: (v) => v.pepDeclaration && v.pepDeclaration !== 'NO', required: true, maxLength: 500 },
  { name: 'sourceOfFunds', label: 'Source of funds for repayments', type: 'textarea', hint: 'e.g. salary, business income', maxLength: 500 },
  { name: 'taxResidencyDeclared', label: 'I have declared all countries where I am tax resident', type: 'checkbox' },
  { name: 'actingOnOwnBehalf', label: 'I am applying on my own behalf and for my own benefit', type: 'checkbox' },
  { name: 'purposeOfLoanConfirmed', label: 'The stated purpose of this loan is accurate', type: 'checkbox' },
];