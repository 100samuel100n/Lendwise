import type { ProductCategory, RepaymentStructure } from './enums';

export interface ProductTypeDef {
  code: string;
  name: string;
  category: ProductCategory;
  borrower: 'INDIVIDUAL' | 'BUSINESS' | 'BOTH';
  secured: boolean;
  structure: RepaymentStructure;
  collateralTypes?: string[];
  needsPropertyModule?: boolean;
  lawfulOnlyWhereAllowed?: boolean;
}

const P = (code: string, name: string, category: ProductCategory, o: Partial<ProductTypeDef> = {}): ProductTypeDef => ({
  code, name, category, borrower: 'INDIVIDUAL', secured: false, structure: 'INSTALLMENT', ...o,
});

/** Central lending catalogue — the six divisions in the blueprint. Actual availability/pricing is configuration, never code. */
export const PRODUCT_TYPES: ProductTypeDef[] = [
  // a) Personal
  P('PERSONAL_EMERGENCY_SMALL', 'Small emergency loan', 'PERSONAL'),
  P('PERSONAL_SHORT_TERM', 'Short-term loan', 'PERSONAL'),
  P('PERSONAL_MEDIUM_TERM', 'Medium-term personal loan', 'PERSONAL'),
  P('PERSONAL_LARGE', 'Large personal loan', 'PERSONAL'),
  P('PERSONAL_DEBT_CONSOLIDATION', 'Debt consolidation loan', 'PERSONAL'),
  P('PERSONAL_MEDICAL', 'Medical expense financing', 'PERSONAL'),
  P('PERSONAL_HOME_IMPROVEMENT', 'Home improvement loan', 'PERSONAL'),
  P('PERSONAL_UNSECURED_INSTALLMENT', 'Unsecured instalment loan', 'PERSONAL'),
  // b) Business
  P('BUSINESS_STARTUP', 'Startup financing', 'BUSINESS', { borrower: 'BUSINESS' }),
  P('BUSINESS_SMALL', 'Small business loan', 'BUSINESS', { borrower: 'BUSINESS' }),
  P('BUSINESS_WORKING_CAPITAL', 'Working capital loan', 'BUSINESS', { borrower: 'BUSINESS' }),
  P('BUSINESS_EXPANSION', 'Business expansion loan', 'BUSINESS', { borrower: 'BUSINESS' }),
  P('BUSINESS_EQUIPMENT', 'Equipment financing', 'BUSINESS', { borrower: 'BUSINESS', secured: true, collateralTypes: ['EQUIPMENT'] }),
  P('BUSINESS_COMMERCIAL_PROPERTY', 'Commercial property loan', 'BUSINESS', { borrower: 'BUSINESS', secured: true, collateralTypes: ['COMMERCIAL_PROPERTY'], needsPropertyModule: true }),
  P('BUSINESS_INVOICE_FINANCING', 'Invoice financing', 'BUSINESS', { borrower: 'BUSINESS', structure: 'INVOICE_ADVANCE', collateralTypes: ['RECEIVABLES'] }),
  P('BUSINESS_CORPORATE', 'Corporate financing', 'BUSINESS', { borrower: 'BUSINESS' }),
  P('BUSINESS_MERCHANT_CASH_FLOW', 'Merchant cash-flow financing (where lawful)', 'BUSINESS', { borrower: 'BUSINESS', structure: 'REMITTANCE_BASED', lawfulOnlyWhereAllowed: true }),
  // c) Mortgage
  P('MORTGAGE_RESIDENTIAL', 'Residential mortgage', 'MORTGAGE', { secured: true, collateralTypes: ['RESIDENTIAL_PROPERTY'], needsPropertyModule: true }),
  P('MORTGAGE_FIRST_TIME_BUYER', 'First-time homebuyer mortgage', 'MORTGAGE', { secured: true, collateralTypes: ['RESIDENTIAL_PROPERTY'], needsPropertyModule: true }),
  P('MORTGAGE_REFINANCE', 'Home refinancing', 'MORTGAGE', { secured: true, collateralTypes: ['RESIDENTIAL_PROPERTY'], needsPropertyModule: true }),
  P('MORTGAGE_HOME_EQUITY_LOAN', 'Home equity loan', 'MORTGAGE', { secured: true, collateralTypes: ['RESIDENTIAL_PROPERTY'], needsPropertyModule: true }),
  P('MORTGAGE_HELOC', 'Home equity line of credit', 'MORTGAGE', { secured: true, structure: 'REVOLVING_FACILITY', collateralTypes: ['RESIDENTIAL_PROPERTY'], needsPropertyModule: true }),
  P('MORTGAGE_BUY_TO_LET', 'Buy-to-let mortgage', 'MORTGAGE', { borrower: 'BOTH', secured: true, structure: 'INTEREST_ONLY_THEN_AMORTIZING', collateralTypes: ['INVESTMENT_PROPERTY'], needsPropertyModule: true }),
  P('MORTGAGE_INVESTMENT_PROPERTY', 'Investment property financing', 'MORTGAGE', { borrower: 'BOTH', secured: true, collateralTypes: ['INVESTMENT_PROPERTY'], needsPropertyModule: true }),
  P('MORTGAGE_COMMERCIAL_RE', 'Commercial real estate mortgage', 'MORTGAGE', { borrower: 'BUSINESS', secured: true, collateralTypes: ['COMMERCIAL_PROPERTY'], needsPropertyModule: true }),
  P('MORTGAGE_CONSTRUCTION', 'Construction financing', 'MORTGAGE', { borrower: 'BOTH', secured: true, structure: 'REVOLVING_FACILITY', collateralTypes: ['LAND', 'PROPERTY_UNDER_CONSTRUCTION'], needsPropertyModule: true }),
  // d) Asset-backed
  P('ASSET_VEHICLE', 'Vehicle financing', 'ASSET_BACKED', { borrower: 'BOTH', secured: true, collateralTypes: ['VEHICLE'] }),
  P('ASSET_MACHINERY', 'Machinery financing', 'ASSET_BACKED', { borrower: 'BUSINESS', secured: true, collateralTypes: ['MACHINERY'] }),
  P('ASSET_EQUIPMENT_LOAN', 'Equipment loan', 'ASSET_BACKED', { borrower: 'BOTH', secured: true, collateralTypes: ['EQUIPMENT'] }),
  P('ASSET_SECURED_PERSONAL', 'Secured personal loan', 'ASSET_BACKED', { secured: true, collateralTypes: ['VEHICLE', 'SAVINGS', 'SECURITIES', 'OTHER_ASSET'] }),
  P('ASSET_REFINANCE', 'Asset refinancing', 'ASSET_BACKED', { borrower: 'BOTH', secured: true, collateralTypes: ['VEHICLE', 'MACHINERY', 'EQUIPMENT'] }),
  // e) Education & specialised
  P('EDU_TUITION', 'Tuition financing', 'EDUCATION'),
  P('EDU_PROFESSIONAL', 'Professional education loan', 'EDUCATION'),
  P('EDU_CAREER_DEVELOPMENT', 'Career development financing', 'EDUCATION'),
  P('EDU_MEDICAL_PROFESSIONAL', 'Medical professional financing', 'EDUCATION'),
  P('EDU_OTHER_PURPOSE', 'Other purpose-specific credit', 'EDUCATION', { borrower: 'BOTH' }),
  // f) High-value & institutional
  P('HV_HNW_PERSONAL', 'High-net-worth personal financing', 'INSTITUTIONAL', { structure: 'INTEREST_ONLY_THEN_AMORTIZING' }),
  P('HV_PRIVATE_SECURED', 'Private secured lending', 'INSTITUTIONAL', { borrower: 'BOTH', secured: true, structure: 'BULLET', collateralTypes: ['PROPERTY', 'SECURITIES', 'OTHER_ASSET'] }),
  P('HV_LARGE_COMMERCIAL_FACILITY', 'Large commercial credit facility', 'INSTITUTIONAL', { borrower: 'BUSINESS', structure: 'REVOLVING_FACILITY' }),
  P('HV_CORPORATE_CREDIT_LINE', 'Corporate credit line', 'INSTITUTIONAL', { borrower: 'BUSINESS', structure: 'REVOLVING_FACILITY' }),
  P('HV_PROPERTY_DEVELOPMENT', 'Property development financing', 'INSTITUTIONAL', { borrower: 'BUSINESS', secured: true, structure: 'REVOLVING_FACILITY', collateralTypes: ['LAND', 'PROPERTY_UNDER_CONSTRUCTION'], needsPropertyModule: true }),
  P('HV_STRUCTURED', 'Structured financing', 'INSTITUTIONAL', { borrower: 'BUSINESS', secured: true, structure: 'BULLET' }),
];

export const PRODUCT_TYPE_BY_CODE = Object.fromEntries(PRODUCT_TYPES.map((p) => [p.code, p])) as Record<string, ProductTypeDef>;
