/**
 * What a customer must declare, and photograph, for each type of pledged asset.
 * Used by the portal form AND validated on the API, so the two never drift apart.
 * Evidence is stored in details.evidence as [{ key, documentId }] where key is a shot/document key below.
 */
export type CField = { name: string; label: string; type?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'money'; required?: boolean; options?: string[]; hint?: string; placeholder?: string };
export type CEvidence = { key: string; label: string; hint?: string; required: boolean; kind: 'COLLATERAL_PHOTO' | 'COLLATERAL_DOCUMENT' };
export interface CollateralForm { label: string; blurb: string; fields: CField[]; evidence: CEvidence[] }

const photo = (key: string, label: string, hint?: string, required = true): CEvidence => ({ key, label, hint, required, kind: 'COLLATERAL_PHOTO' });
const docu = (key: string, label: string, hint?: string, required = true): CEvidence => ({ key, label, hint, required, kind: 'COLLATERAL_DOCUMENT' });
const insured: CField[] = [
  { name: 'insurer', label: 'Insurance company', required: true }, { name: 'policyNumber', label: 'Policy number', required: true },
  { name: 'insuranceExpiry', label: 'Insurance expiry', type: 'date', required: true },
];
const owner: CField = { name: 'ownership', label: 'Ownership', type: 'select', required: true, options: ['Sole owner', 'Joint owner', 'Company owned', 'Held in trust'] };
const liens: CField[] = [
  { name: 'existingCharge', label: 'Is there any existing loan, mortgage or lien on it?', type: 'select', required: true, options: ['No', 'Yes'] },
  { name: 'existingChargeDetails', label: 'If yes: lender and balance outstanding', type: 'textarea' },
];

export const COLLATERAL_FORMS: Record<string, CollateralForm> = {
  RESIDENTIAL_PROPERTY: {
    label: 'Residential property', blurb: 'A home, apartment or other residential building.',
    fields: [
      { name: 'address', label: 'Full property address', required: true, type: 'textarea' }, { name: 'propertyType', label: 'Property type', type: 'select', required: true, options: ['House', 'Apartment / condo', 'Townhouse', 'Other'] },
      { name: 'titleNumber', label: 'Title deed / land registry number', required: true }, owner,
      { name: 'coOwners', label: 'Names of any co-owners', type: 'text' }, { name: 'yearBuilt', label: 'Year built', type: 'number' }, { name: 'floorAreaSqm', label: 'Floor area (m²)', type: 'number', required: true },
      { name: 'bedrooms', label: 'Bedrooms', type: 'number' }, { name: 'occupancy', label: 'Occupancy', type: 'select', required: true, options: ['Owner-occupied', 'Rented to tenants', 'Vacant'] },
      { name: 'estimatedValue', label: 'Your estimate of its value', type: 'money', required: true, hint: 'We will arrange an independent valuation' }, ...liens, ...insured,
    ],
    evidence: [photo('front', 'Front of the property'), photo('rear', 'Rear of the property'), photo('side', 'Side view'), photo('interior1', 'Interior: main living area'), photo('interior2', 'Interior: kitchen'), photo('roof', 'Roof / upper structure', undefined, false),
      docu('title', 'Title deed or land registry extract'), docu('tax', 'Latest property tax / rates bill', undefined, false), docu('insurance', 'Insurance certificate'), docu('valuation', 'Existing valuation report (if any)', undefined, false)],
  },
  COMMERCIAL_PROPERTY: {
    label: 'Commercial property', blurb: 'Offices, shops, warehouses and other business premises.',
    fields: [
      { name: 'address', label: 'Full property address', required: true, type: 'textarea' }, { name: 'propertyType', label: 'Use', type: 'select', required: true, options: ['Office', 'Retail', 'Warehouse / industrial', 'Mixed use', 'Hospitality', 'Other'] },
      { name: 'titleNumber', label: 'Title deed / land registry number', required: true }, owner, { name: 'floorAreaSqm', label: 'Floor area (m²)', type: 'number', required: true }, { name: 'yearBuilt', label: 'Year built', type: 'number' },
      { name: 'occupancy', label: 'Occupancy', type: 'select', required: true, options: ['Owner-occupied', 'Fully let', 'Partly let', 'Vacant'] }, { name: 'annualRent', label: 'Annual rental income (if let)', type: 'money' },
      { name: 'estimatedValue', label: 'Your estimate of its value', type: 'money', required: true }, ...liens, ...insured,
    ],
    evidence: [photo('front', 'Front of the building'), photo('rear', 'Rear of the building'), photo('side', 'Side view'), photo('interior1', 'Interior: main area'), photo('interior2', 'Interior: second area', undefined, false),
      docu('title', 'Title deed or land registry extract'), docu('lease', 'Leases / tenancy schedule (if let)', undefined, false), docu('insurance', 'Insurance certificate'), docu('valuation', 'Existing valuation report (if any)', undefined, false)],
  },
  LAND: {
    label: 'Land', blurb: 'Undeveloped land, plots and farmland.',
    fields: [
      { name: 'location', label: 'Location / address', required: true, type: 'textarea' }, { name: 'parcelNumber', label: 'Parcel / plot number', required: true }, { name: 'titleNumber', label: 'Title deed number', required: true }, owner,
      { name: 'areaSqm', label: 'Area (m²)', type: 'number', required: true }, { name: 'zoning', label: 'Zoning / permitted use', type: 'select', required: true, options: ['Residential', 'Commercial', 'Agricultural', 'Industrial', 'Unzoned / unknown'] },
      { name: 'accessRoad', label: 'Has legal road access?', type: 'select', required: true, options: ['Yes', 'No'] }, { name: 'estimatedValue', label: 'Your estimate of its value', type: 'money', required: true }, ...liens,
    ],
    evidence: [photo('boundary1', 'Boundary / corner 1'), photo('boundary2', 'Boundary / corner 2'), photo('overview', 'Overview of the whole plot'), photo('access', 'Access road', undefined, false), docu('title', 'Title deed'), docu('survey', 'Survey plan / beacon certificate', undefined, false)],
  },
  VEHICLE: {
    label: 'Vehicle', blurb: 'Cars, trucks, motorcycles and other road vehicles.',
    fields: [
      { name: 'make', label: 'Make', required: true }, { name: 'model', label: 'Model', required: true }, { name: 'year', label: 'Year of manufacture', type: 'number', required: true }, { name: 'vin', label: 'VIN / chassis number', required: true },
      { name: 'registrationNumber', label: 'Registration / plate number', required: true }, { name: 'mileage', label: 'Mileage / odometer reading', type: 'number', required: true }, { name: 'colour', label: 'Colour' },
      { name: 'fuel', label: 'Fuel type', type: 'select', options: ['Petrol', 'Diesel', 'Hybrid', 'Electric', 'Other'] }, { name: 'condition', label: 'Condition', type: 'select', required: true, options: ['Excellent', 'Good', 'Fair', 'Needs repair'] },
      { name: 'registeredOwnerName', label: 'Name on the registration document', required: true, hint: 'Must match your name' }, { name: 'estimatedValue', label: 'Your estimate of its value', type: 'money', required: true }, ...liens, ...insured,
    ],
    evidence: [photo('front', 'Front of the vehicle'), photo('rear', 'Rear of the vehicle'), photo('left', 'Left side'), photo('right', 'Right side'), photo('odometer', 'Dashboard showing the odometer'), photo('vin', 'VIN plate', 'Usually at the base of the windscreen or in the door frame'), photo('interior', 'Interior'), photo('engine', 'Engine bay', undefined, false),
      docu('registration', 'Registration certificate / logbook'), docu('insurance', 'Insurance certificate'), docu('service', 'Service history (if any)', undefined, false)],
  },
  EQUIPMENT: {
    label: 'Equipment', blurb: 'Business equipment, tools and technology.',
    fields: [
      { name: 'equipmentType', label: 'What is it?', required: true }, { name: 'manufacturer', label: 'Manufacturer', required: true }, { name: 'model', label: 'Model', required: true }, { name: 'serialNumber', label: 'Serial number', required: true },
      { name: 'year', label: 'Year of manufacture', type: 'number', required: true }, { name: 'purchasePrice', label: 'Purchase price', type: 'money', required: true }, { name: 'purchaseDate', label: 'Purchase date', type: 'date', required: true },
      { name: 'condition', label: 'Condition', type: 'select', required: true, options: ['Like new', 'Good', 'Fair', 'Poor'] }, { name: 'location', label: 'Where is it kept?', required: true, type: 'textarea' }, { name: 'estimatedValue', label: 'Your estimate of its value', type: 'money', required: true }, ...liens, ...insured,
    ],
    evidence: [photo('overall', 'The whole item'), photo('serial', 'Serial / identification plate'), photo('detail', 'Close-up of the main parts'), photo('location', 'Where it is kept'), docu('invoice', 'Purchase invoice or receipt'), docu('insurance', 'Insurance certificate'), docu('maintenance', 'Maintenance records', undefined, false)],
  },
  MACHINERY: {
    label: 'Machinery', blurb: 'Heavy and industrial machinery, plant and agricultural machines.',
    fields: [
      { name: 'machineType', label: 'Type of machine', required: true }, { name: 'manufacturer', label: 'Manufacturer', required: true }, { name: 'model', label: 'Model', required: true }, { name: 'serialNumber', label: 'Serial / chassis number', required: true },
      { name: 'year', label: 'Year of manufacture', type: 'number', required: true }, { name: 'hoursUsed', label: 'Hours of use (hour meter)', type: 'number', required: true }, { name: 'purchasePrice', label: 'Purchase price', type: 'money', required: true },
      { name: 'condition', label: 'Condition', type: 'select', required: true, options: ['Like new', 'Good', 'Fair', 'Poor'] }, { name: 'location', label: 'Where is it kept?', required: true, type: 'textarea' }, { name: 'estimatedValue', label: 'Your estimate of its value', type: 'money', required: true }, ...liens, ...insured,
    ],
    evidence: [photo('front', 'Front'), photo('rear', 'Rear'), photo('left', 'Left side'), photo('right', 'Right side'), photo('serial', 'Serial / identification plate'), photo('hourmeter', 'Hour meter reading'), docu('invoice', 'Purchase invoice or ownership document'), docu('insurance', 'Insurance certificate'), docu('maintenance', 'Maintenance / inspection records', undefined, false)],
  },
  RECEIVABLES: {
    label: 'Invoices & receivables', blurb: 'Money your customers owe your business.',
    fields: [
      { name: 'businessName', label: 'Your business name', required: true }, { name: 'debtors', label: 'Main debtors (who owes you)', required: true, type: 'textarea' }, { name: 'totalOutstanding', label: 'Total outstanding', type: 'money', required: true },
      { name: 'invoiceCount', label: 'Number of invoices', type: 'number', required: true }, { name: 'averageDaysToPay', label: 'Average days customers take to pay', type: 'number', required: true }, { name: 'oldestInvoiceDate', label: 'Oldest unpaid invoice date', type: 'date', required: true },
      { name: 'disputes', label: 'Any invoices disputed?', type: 'select', required: true, options: ['No', 'Yes'] }, { name: 'previouslyAssigned', label: 'Already pledged or sold to another lender?', type: 'select', required: true, options: ['No', 'Yes'] },
    ],
    evidence: [docu('ageing', 'Receivables ageing report'), docu('invoices', 'Copies of the invoices'), docu('contracts', 'Customer contracts / purchase orders', undefined, false), docu('bank', 'Bank statement showing recent customer payments', undefined, false)],
  },
  SECURITIES: {
    label: 'Shares & securities', blurb: 'Listed shares, bonds and funds held with a broker or custodian.',
    fields: [
      { name: 'custodian', label: 'Broker / custodian', required: true }, { name: 'accountNumberLast4', label: 'Last 4 digits of the account number', required: true }, { name: 'accountHolder', label: 'Account holder name', required: true },
      { name: 'holdings', label: 'Holdings (name / ticker / ISIN and quantity)', required: true, type: 'textarea' }, { name: 'marketValue', label: 'Current market value', type: 'money', required: true }, { name: 'restrictions', label: 'Any lock-ups, restrictions or existing pledges?', type: 'select', required: true, options: ['None', 'Yes'] },
      { name: 'restrictionDetails', label: 'If yes: describe', type: 'textarea' },
    ],
    evidence: [docu('statement', 'Latest account statement (under 30 days old)'), docu('ownership', 'Proof the account is in your name', undefined, false)],
  },
  SAVINGS: {
    label: 'Savings & deposits', blurb: 'Cash savings and term deposits you will pledge.',
    fields: [
      { name: 'bank', label: 'Bank', required: true }, { name: 'accountType', label: 'Account type', type: 'select', required: true, options: ['Savings', 'Fixed / term deposit', 'Money market', 'Other'] }, { name: 'accountHolder', label: 'Account holder name', required: true },
      { name: 'accountNumberLast4', label: 'Last 4 digits of the account number', required: true }, { name: 'balance', label: 'Balance', type: 'money', required: true }, { name: 'maturityDate', label: 'Maturity date (term deposits)', type: 'date' },
      { name: 'restrictions', label: 'Any restrictions or existing pledges?', type: 'select', required: true, options: ['None', 'Yes'] },
    ],
    evidence: [docu('statement', 'Latest statement or deposit certificate (under 30 days old)')],
  },
  OTHER: {
    label: 'Other asset', blurb: 'Jewellery, art, livestock, stock inventory or anything else of value.',
    fields: [
      { name: 'assetCategory', label: 'What kind of asset?', required: true }, { name: 'identifiers', label: 'Serial numbers, hallmarks or other identifiers', type: 'textarea' }, { name: 'acquiredOn', label: 'When did you acquire it?', type: 'date' },
      { name: 'acquisitionCost', label: 'What did it cost?', type: 'money' }, { name: 'location', label: 'Where is it kept?', required: true, type: 'textarea' }, { name: 'estimatedValue', label: 'Your estimate of its value', type: 'money', required: true }, ...liens,
    ],
    evidence: [photo('overall', 'The whole item'), photo('detail', 'Close-up / identifying marks'), photo('location', 'Where it is kept'), docu('proof', 'Proof of ownership or purchase'), docu('appraisal', 'Appraisal or valuation (if any)', undefined, false)],
  },
};

// Types used by catalogue products (buy-to-let, construction) that previously had no form, so they could never be declared.
COLLATERAL_FORMS.INVESTMENT_PROPERTY = {
  ...COLLATERAL_FORMS.RESIDENTIAL_PROPERTY,
  label: 'Investment property', blurb: 'A property you rent out or hold as an investment (buy-to-let, holiday let, rental block).',
  fields: [...COLLATERAL_FORMS.RESIDENTIAL_PROPERTY.fields.filter((f) => f.name !== 'occupancy'),
    { name: 'occupancy', label: 'Occupancy', type: 'select', required: true, options: ['Rented to tenants', 'Vacant — to be let', 'Short-term / holiday let', 'Owner-occupied'] },
    { name: 'monthlyRent', label: 'Monthly rent received or expected', type: 'money', required: true }],
};
COLLATERAL_FORMS.PROPERTY_UNDER_CONSTRUCTION = {
  ...COLLATERAL_FORMS.LAND,
  label: 'Property under construction', blurb: 'A building being built or substantially renovated on land you own.',
  fields: [...COLLATERAL_FORMS.LAND.fields,
    { name: 'completionPct', label: 'Estimated % complete', type: 'number', required: true },
    { name: 'plannedCompletion', label: 'Planned completion date', type: 'date', required: true },
    { name: 'buildCost', label: 'Total build cost (budget)', type: 'money', required: true }],
  evidence: [...COLLATERAL_FORMS.LAND.evidence, { key: 'buildPlans', label: 'Approved building plans / permit', required: true, kind: 'COLLATERAL_DOCUMENT' }, { key: 'progress', label: 'Photo of current progress', required: true, kind: 'COLLATERAL_PHOTO' }],
};


/** Returns human-readable problems; an empty list means the declaration is complete. */
export function checkCollateralDeclaration(type: string, details: Record<string, any> | undefined): string[] {
  const form = COLLATERAL_FORMS[type]; if (!form) return ['Unknown asset type'];
  const d = details ?? {}; const out: string[] = [];
  for (const f of form.fields) { const v = d[f.name]; if (f.required && (v === undefined || v === null || String(v).trim() === '')) out.push(`${f.label} is required`); }
  const have = new Set(((d.evidence ?? []) as { key: string }[]).map((e) => e.key));
  for (const e of form.evidence) if (e.required && !have.has(e.key)) out.push(`${e.kind === 'COLLATERAL_PHOTO' ? 'Photo' : 'Document'} required: ${e.label}`);
  return out;
}