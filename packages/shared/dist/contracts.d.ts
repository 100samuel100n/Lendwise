import { z } from 'zod';
export declare const RegisterSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodEffects<z.ZodString, string, string>;
    country: z.ZodString;
    preferredLanguage: z.ZodDefault<z.ZodString>;
    accountType: z.ZodDefault<z.ZodEnum<["INDIVIDUAL", "BUSINESS"]>>;
    acceptTerms: z.ZodLiteral<true>;
    deviceId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    accountType: "BUSINESS" | "INDIVIDUAL";
    email: string;
    password: string;
    country: string;
    preferredLanguage: string;
    acceptTerms: true;
    deviceId?: string | undefined;
}, {
    email: string;
    password: string;
    country: string;
    acceptTerms: true;
    accountType?: "BUSINESS" | "INDIVIDUAL" | undefined;
    preferredLanguage?: string | undefined;
    deviceId?: string | undefined;
}>;
export declare const LoginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
    deviceId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
    deviceId?: string | undefined;
}, {
    email: string;
    password: string;
    deviceId?: string | undefined;
}>;
export declare const VerifyCodeSchema: z.ZodObject<{
    code: z.ZodString;
}, "strip", z.ZodTypeAny, {
    code: string;
}, {
    code: string;
}>;
export declare const PhoneStartSchema: z.ZodObject<{
    phone: z.ZodString;
}, "strip", z.ZodTypeAny, {
    phone: string;
}, {
    phone: string;
}>;
export declare const MfaChallengeSchema: z.ZodObject<{
    challengeId: z.ZodString;
    code: z.ZodString;
    method: z.ZodDefault<z.ZodEnum<["TOTP", "SMS", "BACKUP_CODE"]>>;
}, "strip", z.ZodTypeAny, {
    code: string;
    challengeId: string;
    method: "SMS" | "TOTP" | "BACKUP_CODE";
}, {
    code: string;
    challengeId: string;
    method?: "SMS" | "TOTP" | "BACKUP_CODE" | undefined;
}>;
export declare const StepUpSchema: z.ZodObject<{
    code: z.ZodOptional<z.ZodString>;
    method: z.ZodDefault<z.ZodEnum<["TOTP", "SMS", "BACKUP_CODE", "PASSKEY"]>>;
    passkeyResponse: z.ZodOptional<z.ZodAny>;
}, "strip", z.ZodTypeAny, {
    method: "SMS" | "PASSKEY" | "TOTP" | "BACKUP_CODE";
    code?: string | undefined;
    passkeyResponse?: any;
}, {
    code?: string | undefined;
    method?: "SMS" | "PASSKEY" | "TOTP" | "BACKUP_CODE" | undefined;
    passkeyResponse?: any;
}>;
export declare const PasswordResetRequestSchema: z.ZodObject<{
    email: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
}, {
    email: string;
}>;
export declare const PasswordResetSchema: z.ZodObject<{
    token: z.ZodString;
    password: z.ZodEffects<z.ZodString, string, string>;
}, "strip", z.ZodTypeAny, {
    password: string;
    token: string;
}, {
    password: string;
    token: string;
}>;
export declare const ChangePasswordSchema: z.ZodObject<{
    currentPassword: z.ZodString;
    newPassword: z.ZodEffects<z.ZodString, string, string>;
}, "strip", z.ZodTypeAny, {
    currentPassword: string;
    newPassword: string;
}, {
    currentPassword: string;
    newPassword: string;
}>;
export declare const CalculatorSchema: z.ZodObject<{
    productId: z.ZodString;
    amountMinor: z.ZodNumber;
    termPeriods: z.ZodNumber;
    frequency: z.ZodEnum<["WEEKLY", "BIWEEKLY", "FOUR_WEEKLY", "SEMI_MONTHLY", "MONTHLY", "QUARTERLY", "SEMI_ANNUAL", "ANNUAL"]>;
    region: z.ZodOptional<z.ZodString>;
    firstDueDate: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    productId: string;
    amountMinor: number;
    termPeriods: number;
    frequency: "WEEKLY" | "BIWEEKLY" | "FOUR_WEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | "QUARTERLY" | "SEMI_ANNUAL" | "ANNUAL";
    region?: string | undefined;
    firstDueDate?: string | undefined;
}, {
    productId: string;
    amountMinor: number;
    termPeriods: number;
    frequency: "WEEKLY" | "BIWEEKLY" | "FOUR_WEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | "QUARTERLY" | "SEMI_ANNUAL" | "ANNUAL";
    region?: string | undefined;
    firstDueDate?: string | undefined;
}>;
export declare const LoanSelectionSchema: z.ZodObject<{
    country: z.ZodString;
    region: z.ZodOptional<z.ZodString>;
    category: z.ZodEnum<["PERSONAL", "BUSINESS", "MORTGAGE", "ASSET_BACKED", "EDUCATION", "INSTITUTIONAL"]>;
    productId: z.ZodString;
    amountMinor: z.ZodNumber;
    currency: z.ZodString;
    purpose: z.ZodString;
    termPeriods: z.ZodNumber;
    frequency: z.ZodEnum<["WEEKLY", "BIWEEKLY", "FOUR_WEEKLY", "SEMI_MONTHLY", "MONTHLY", "QUARTERLY", "SEMI_ANNUAL", "ANNUAL"]>;
    repeatBorrower: z.ZodOptional<z.ZodBoolean>;
    refinancesLoanId: z.ZodOptional<z.ZodString>;
    applicantType: z.ZodDefault<z.ZodEnum<["INDIVIDUAL", "BUSINESS"]>>;
    businessId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    category: "PERSONAL" | "BUSINESS" | "MORTGAGE" | "ASSET_BACKED" | "EDUCATION" | "INSTITUTIONAL";
    country: string;
    productId: string;
    amountMinor: number;
    termPeriods: number;
    frequency: "WEEKLY" | "BIWEEKLY" | "FOUR_WEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | "QUARTERLY" | "SEMI_ANNUAL" | "ANNUAL";
    currency: string;
    purpose: string;
    applicantType: "BUSINESS" | "INDIVIDUAL";
    region?: string | undefined;
    repeatBorrower?: boolean | undefined;
    refinancesLoanId?: string | undefined;
    businessId?: string | undefined;
}, {
    category: "PERSONAL" | "BUSINESS" | "MORTGAGE" | "ASSET_BACKED" | "EDUCATION" | "INSTITUTIONAL";
    country: string;
    productId: string;
    amountMinor: number;
    termPeriods: number;
    frequency: "WEEKLY" | "BIWEEKLY" | "FOUR_WEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | "QUARTERLY" | "SEMI_ANNUAL" | "ANNUAL";
    currency: string;
    purpose: string;
    region?: string | undefined;
    repeatBorrower?: boolean | undefined;
    refinancesLoanId?: string | undefined;
    applicantType?: "BUSINESS" | "INDIVIDUAL" | undefined;
    businessId?: string | undefined;
}>;
export declare const PersonalProfileSchema: z.ZodObject<{
    legalFirstName: z.ZodString;
    middleName: z.ZodOptional<z.ZodString>;
    legalLastName: z.ZodString;
    previousNames: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    dateOfBirth: z.ZodString;
    countryOfBirth: z.ZodOptional<z.ZodString>;
    citizenships: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    countryOfResidence: z.ZodString;
    gender: z.ZodOptional<z.ZodString>;
    maritalStatus: z.ZodOptional<z.ZodString>;
    residentialStatus: z.ZodEnum<["CITIZEN", "PERMANENT_RESIDENT", "TEMPORARY_RESIDENT", "OTHER"]>;
    preferredLanguage: z.ZodString;
    taxResidencies: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    secondaryEmail: z.ZodOptional<z.ZodString>;
    alternativePhone: z.ZodOptional<z.ZodString>;
    mailingAddress: z.ZodOptional<z.ZodObject<{
        line1: z.ZodString;
        line2: z.ZodOptional<z.ZodString>;
        unit: z.ZodOptional<z.ZodString>;
        city: z.ZodString;
        region: z.ZodOptional<z.ZodString>;
        postalCode: z.ZodString;
        country: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    }, {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    preferredLanguage: string;
    legalFirstName: string;
    legalLastName: string;
    dateOfBirth: string;
    countryOfResidence: string;
    residentialStatus: "OTHER" | "CITIZEN" | "PERMANENT_RESIDENT" | "TEMPORARY_RESIDENT";
    middleName?: string | undefined;
    previousNames?: string[] | undefined;
    countryOfBirth?: string | undefined;
    citizenships?: string[] | undefined;
    gender?: string | undefined;
    maritalStatus?: string | undefined;
    taxResidencies?: string[] | undefined;
    secondaryEmail?: string | undefined;
    alternativePhone?: string | undefined;
    mailingAddress?: {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    } | undefined;
}, {
    preferredLanguage: string;
    legalFirstName: string;
    legalLastName: string;
    dateOfBirth: string;
    countryOfResidence: string;
    residentialStatus: "OTHER" | "CITIZEN" | "PERMANENT_RESIDENT" | "TEMPORARY_RESIDENT";
    middleName?: string | undefined;
    previousNames?: string[] | undefined;
    countryOfBirth?: string | undefined;
    citizenships?: string[] | undefined;
    gender?: string | undefined;
    maritalStatus?: string | undefined;
    taxResidencies?: string[] | undefined;
    secondaryEmail?: string | undefined;
    alternativePhone?: string | undefined;
    mailingAddress?: {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    } | undefined;
}>;
export declare const ResidencySchema: z.ZodObject<{
    address: z.ZodObject<{
        line1: z.ZodString;
        line2: z.ZodOptional<z.ZodString>;
        unit: z.ZodOptional<z.ZodString>;
        city: z.ZodString;
        region: z.ZodOptional<z.ZodString>;
        postalCode: z.ZodString;
        country: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    }, {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    }>;
    residentSince: z.ZodString;
    tenure: z.ZodOptional<z.ZodEnum<["OWNER", "MORTGAGED", "RENTING", "LIVING_WITH_FAMILY", "OTHER"]>>;
    previousAddress: z.ZodOptional<z.ZodObject<{
        line1: z.ZodString;
        line2: z.ZodOptional<z.ZodString>;
        unit: z.ZodOptional<z.ZodString>;
        city: z.ZodString;
        region: z.ZodOptional<z.ZodString>;
        postalCode: z.ZodString;
        country: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    }, {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    }>>;
    proofDocumentIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    address: {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    };
    residentSince: string;
    tenure?: "OTHER" | "OWNER" | "MORTGAGED" | "RENTING" | "LIVING_WITH_FAMILY" | undefined;
    previousAddress?: {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    } | undefined;
    proofDocumentIds?: string[] | undefined;
}, {
    address: {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    };
    residentSince: string;
    tenure?: "OTHER" | "OWNER" | "MORTGAGED" | "RENTING" | "LIVING_WITH_FAMILY" | undefined;
    previousAddress?: {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    } | undefined;
    proofDocumentIds?: string[] | undefined;
}>;
/**
 * Identity step.
 *  - TWO documents: a primary ID (national / state / provincial ID) plus a driving licence or passport. A second document may be waived per application by an admin (see identity-waiver endpoints).
 *  - The facial check is ALWAYS required, and only after the customer has given biometric consent (biometricConsentId must be a granted BIOMETRIC_LIVENESS consent).
 */
export declare const IdentitySchema: z.ZodEffects<z.ZodObject<{
    documentType: z.ZodEnum<["PASSPORT", "NATIONAL_ID_CARD", "DRIVING_LICENCE", "RESIDENCE_PERMIT", "STATE_ID", "PROVINCIAL_ID"]>;
    documentNumber: z.ZodOptional<z.ZodString>;
    documentIssuingCountry: z.ZodOptional<z.ZodString>;
    documentExpiry: z.ZodOptional<z.ZodString>;
    documentIssueDate: z.ZodOptional<z.ZodString>;
    /** true ⇒ reuse the document number / national identifier already saved on this draft instead of asking for them again */
    keepExisting: z.ZodOptional<z.ZodBoolean>;
    frontDocumentId: z.ZodString;
    backDocumentId: z.ZodOptional<z.ZodString>;
    secondDocument: z.ZodOptional<z.ZodEffects<z.ZodObject<{
        documentType: z.ZodEnum<["PASSPORT", "NATIONAL_ID_CARD", "DRIVING_LICENCE", "RESIDENCE_PERMIT", "STATE_ID", "PROVINCIAL_ID"]>;
        /** Required unless `keepExisting` is true (the details already saved for this draft are reused, so the customer does not retype them). */
        documentNumber: z.ZodOptional<z.ZodString>;
        documentIssuingCountry: z.ZodOptional<z.ZodString>;
        documentExpiry: z.ZodOptional<z.ZodString>;
        documentIssueDate: z.ZodOptional<z.ZodString>;
        frontDocumentId: z.ZodString;
        backDocumentId: z.ZodOptional<z.ZodString>;
        keepExisting: z.ZodOptional<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
    }, {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
    }>, {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
    }, {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
    }>>;
    selfieDocumentId: z.ZodString;
    biometricConsentId: z.ZodString;
    /** Stored with the facial check: the full recording and the screenshots taken at every stage. Never shown back to the customer. */
    livenessVideoDocumentId: z.ZodOptional<z.ZodString>;
    livenessFrameDocumentIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    /** Sensitive national identifier — accepted ONLY on this step, tokenised into the vault immediately */
    nationalIdentifier: z.ZodOptional<z.ZodObject<{
        type: z.ZodString;
        value: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        type: string;
        value: string;
    }, {
        type: string;
        value: string;
    }>>;
    mrzLines: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
    frontDocumentId: string;
    selfieDocumentId: string;
    biometricConsentId: string;
    documentNumber?: string | undefined;
    documentIssuingCountry?: string | undefined;
    documentExpiry?: string | undefined;
    documentIssueDate?: string | undefined;
    backDocumentId?: string | undefined;
    keepExisting?: boolean | undefined;
    secondDocument?: {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
    } | undefined;
    livenessVideoDocumentId?: string | undefined;
    livenessFrameDocumentIds?: string[] | undefined;
    nationalIdentifier?: {
        type: string;
        value: string;
    } | undefined;
    mrzLines?: string[] | undefined;
}, {
    documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
    frontDocumentId: string;
    selfieDocumentId: string;
    biometricConsentId: string;
    documentNumber?: string | undefined;
    documentIssuingCountry?: string | undefined;
    documentExpiry?: string | undefined;
    documentIssueDate?: string | undefined;
    backDocumentId?: string | undefined;
    keepExisting?: boolean | undefined;
    secondDocument?: {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
    } | undefined;
    livenessVideoDocumentId?: string | undefined;
    livenessFrameDocumentIds?: string[] | undefined;
    nationalIdentifier?: {
        type: string;
        value: string;
    } | undefined;
    mrzLines?: string[] | undefined;
}>, {
    documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
    frontDocumentId: string;
    selfieDocumentId: string;
    biometricConsentId: string;
    documentNumber?: string | undefined;
    documentIssuingCountry?: string | undefined;
    documentExpiry?: string | undefined;
    documentIssueDate?: string | undefined;
    backDocumentId?: string | undefined;
    keepExisting?: boolean | undefined;
    secondDocument?: {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
    } | undefined;
    livenessVideoDocumentId?: string | undefined;
    livenessFrameDocumentIds?: string[] | undefined;
    nationalIdentifier?: {
        type: string;
        value: string;
    } | undefined;
    mrzLines?: string[] | undefined;
}, {
    documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
    frontDocumentId: string;
    selfieDocumentId: string;
    biometricConsentId: string;
    documentNumber?: string | undefined;
    documentIssuingCountry?: string | undefined;
    documentExpiry?: string | undefined;
    documentIssueDate?: string | undefined;
    backDocumentId?: string | undefined;
    keepExisting?: boolean | undefined;
    secondDocument?: {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
    } | undefined;
    livenessVideoDocumentId?: string | undefined;
    livenessFrameDocumentIds?: string[] | undefined;
    nationalIdentifier?: {
        type: string;
        value: string;
    } | undefined;
    mrzLines?: string[] | undefined;
}>;
export declare const EmploymentSchema: z.ZodObject<{
    status: z.ZodEnum<["EMPLOYED", "SELF_EMPLOYED", "BUSINESS_OWNER", "RETIRED", "UNEMPLOYED", "STUDENT", "OTHER"]>;
    employmentType: z.ZodOptional<z.ZodEnum<["FULL_TIME", "PART_TIME", "CONTRACT", "TEMPORARY", "ZERO_HOURS", "OTHER"]>>;
    employerName: z.ZodOptional<z.ZodString>;
    employerAddress: z.ZodOptional<z.ZodObject<{
        line1: z.ZodString;
        line2: z.ZodOptional<z.ZodString>;
        unit: z.ZodOptional<z.ZodString>;
        city: z.ZodString;
        region: z.ZodOptional<z.ZodString>;
        postalCode: z.ZodString;
        country: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    }, {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    }>>;
    employerPhone: z.ZodOptional<z.ZodString>;
    jobTitle: z.ZodOptional<z.ZodString>;
    occupation: z.ZodOptional<z.ZodString>;
    industry: z.ZodOptional<z.ZodString>;
    startDate: z.ZodOptional<z.ZodString>;
    contractType: z.ZodOptional<z.ZodString>;
    grossAnnualIncomeMinor: z.ZodOptional<z.ZodNumber>;
    netMonthlyIncomeMinor: z.ZodOptional<z.ZodNumber>;
    salaryFrequency: z.ZodOptional<z.ZodEnum<["WEEKLY", "BIWEEKLY", "SEMI_MONTHLY", "MONTHLY"]>>;
    additionalIncomeMinor: z.ZodOptional<z.ZodNumber>;
    previousEmployer: z.ZodOptional<z.ZodObject<{
        name: z.ZodString;
        from: z.ZodString;
        to: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        name: string;
        from: string;
        to: string;
    }, {
        name: string;
        from: string;
        to: string;
    }>>;
    selfEmployed: z.ZodOptional<z.ZodObject<{
        businessName: z.ZodString;
        registrationNumber: z.ZodOptional<z.ZodString>;
        ownershipPct: z.ZodNumber;
        tradingSince: z.ZodString;
        annualRevenueMinor: z.ZodNumber;
        annualExpensesMinor: z.ZodNumber;
        netProfitMinor: z.ZodOptional<z.ZodNumber>;
        hasAccountant: z.ZodOptional<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        businessName: string;
        ownershipPct: number;
        tradingSince: string;
        annualRevenueMinor: number;
        annualExpensesMinor: number;
        registrationNumber?: string | undefined;
        netProfitMinor?: number | undefined;
        hasAccountant?: boolean | undefined;
    }, {
        businessName: string;
        ownershipPct: number;
        tradingSince: string;
        annualRevenueMinor: number;
        annualExpensesMinor: number;
        registrationNumber?: string | undefined;
        netProfitMinor?: number | undefined;
        hasAccountant?: boolean | undefined;
    }>>;
    retirementIncomeMinor: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    status: "EMPLOYED" | "SELF_EMPLOYED" | "BUSINESS_OWNER" | "RETIRED" | "UNEMPLOYED" | "STUDENT" | "OTHER";
    employmentType?: "OTHER" | "FULL_TIME" | "PART_TIME" | "CONTRACT" | "TEMPORARY" | "ZERO_HOURS" | undefined;
    employerName?: string | undefined;
    employerAddress?: {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    } | undefined;
    employerPhone?: string | undefined;
    jobTitle?: string | undefined;
    occupation?: string | undefined;
    industry?: string | undefined;
    startDate?: string | undefined;
    contractType?: string | undefined;
    grossAnnualIncomeMinor?: number | undefined;
    netMonthlyIncomeMinor?: number | undefined;
    salaryFrequency?: "WEEKLY" | "BIWEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | undefined;
    additionalIncomeMinor?: number | undefined;
    previousEmployer?: {
        name: string;
        from: string;
        to: string;
    } | undefined;
    selfEmployed?: {
        businessName: string;
        ownershipPct: number;
        tradingSince: string;
        annualRevenueMinor: number;
        annualExpensesMinor: number;
        registrationNumber?: string | undefined;
        netProfitMinor?: number | undefined;
        hasAccountant?: boolean | undefined;
    } | undefined;
    retirementIncomeMinor?: number | undefined;
}, {
    status: "EMPLOYED" | "SELF_EMPLOYED" | "BUSINESS_OWNER" | "RETIRED" | "UNEMPLOYED" | "STUDENT" | "OTHER";
    employmentType?: "OTHER" | "FULL_TIME" | "PART_TIME" | "CONTRACT" | "TEMPORARY" | "ZERO_HOURS" | undefined;
    employerName?: string | undefined;
    employerAddress?: {
        country: string;
        line1: string;
        city: string;
        postalCode: string;
        region?: string | undefined;
        line2?: string | undefined;
        unit?: string | undefined;
    } | undefined;
    employerPhone?: string | undefined;
    jobTitle?: string | undefined;
    occupation?: string | undefined;
    industry?: string | undefined;
    startDate?: string | undefined;
    contractType?: string | undefined;
    grossAnnualIncomeMinor?: number | undefined;
    netMonthlyIncomeMinor?: number | undefined;
    salaryFrequency?: "WEEKLY" | "BIWEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | undefined;
    additionalIncomeMinor?: number | undefined;
    previousEmployer?: {
        name: string;
        from: string;
        to: string;
    } | undefined;
    selfEmployed?: {
        businessName: string;
        ownershipPct: number;
        tradingSince: string;
        annualRevenueMinor: number;
        annualExpensesMinor: number;
        registrationNumber?: string | undefined;
        netProfitMinor?: number | undefined;
        hasAccountant?: boolean | undefined;
    } | undefined;
    retirementIncomeMinor?: number | undefined;
}>;
export declare const FinancialProfileSchema: z.ZodObject<{
    currency: z.ZodString;
    income: z.ZodArray<z.ZodObject<{
        source: z.ZodEnum<["SALARY", "BUSINESS", "RENTAL", "INVESTMENT", "PENSION", "BENEFITS", "OTHER"]>;
        monthlyMinor: z.ZodNumber;
        verified: z.ZodOptional<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        source: "BUSINESS" | "OTHER" | "SALARY" | "RENTAL" | "INVESTMENT" | "PENSION" | "BENEFITS";
        monthlyMinor: number;
        verified?: boolean | undefined;
    }, {
        source: "BUSINESS" | "OTHER" | "SALARY" | "RENTAL" | "INVESTMENT" | "PENSION" | "BENEFITS";
        monthlyMinor: number;
        verified?: boolean | undefined;
    }>, "many">;
    expenses: z.ZodObject<{
        housingMinor: z.ZodNumber;
        utilitiesMinor: z.ZodNumber;
        transportMinor: z.ZodNumber;
        foodMinor: z.ZodNumber;
        insuranceMinor: z.ZodNumber;
        childcareMinor: z.ZodOptional<z.ZodNumber>;
        otherCommitmentsMinor: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        housingMinor: number;
        utilitiesMinor: number;
        transportMinor: number;
        foodMinor: number;
        insuranceMinor: number;
        otherCommitmentsMinor: number;
        childcareMinor?: number | undefined;
    }, {
        housingMinor: number;
        utilitiesMinor: number;
        transportMinor: number;
        foodMinor: number;
        insuranceMinor: number;
        otherCommitmentsMinor: number;
        childcareMinor?: number | undefined;
    }>;
    liabilities: z.ZodArray<z.ZodObject<{
        kind: z.ZodEnum<["CREDIT_CARD", "MORTGAGE", "PERSONAL_LOAN", "AUTO_LOAN", "STUDENT_LOAN", "OVERDRAFT", "GUARANTEE", "OTHER"]>;
        lender: z.ZodOptional<z.ZodString>;
        outstandingMinor: z.ZodNumber;
        monthlyPaymentMinor: z.ZodNumber;
        limitMinor: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        kind: "MORTGAGE" | "OTHER" | "CREDIT_CARD" | "PERSONAL_LOAN" | "AUTO_LOAN" | "STUDENT_LOAN" | "OVERDRAFT" | "GUARANTEE";
        outstandingMinor: number;
        monthlyPaymentMinor: number;
        lender?: string | undefined;
        limitMinor?: number | undefined;
    }, {
        kind: "MORTGAGE" | "OTHER" | "CREDIT_CARD" | "PERSONAL_LOAN" | "AUTO_LOAN" | "STUDENT_LOAN" | "OVERDRAFT" | "GUARANTEE";
        outstandingMinor: number;
        monthlyPaymentMinor: number;
        lender?: string | undefined;
        limitMinor?: number | undefined;
    }>, "many">;
    assets: z.ZodArray<z.ZodObject<{
        kind: z.ZodEnum<["PROPERTY", "VEHICLE", "SAVINGS", "INVESTMENTS", "BUSINESS", "OTHER"]>;
        description: z.ZodOptional<z.ZodString>;
        valueMinor: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        kind: "BUSINESS" | "OTHER" | "VEHICLE" | "SAVINGS" | "PROPERTY" | "INVESTMENTS";
        valueMinor: number;
        description?: string | undefined;
    }, {
        kind: "BUSINESS" | "OTHER" | "VEHICLE" | "SAVINGS" | "PROPERTY" | "INVESTMENTS";
        valueMinor: number;
        description?: string | undefined;
    }>, "many">;
    dependants: z.ZodOptional<z.ZodNumber>;
    bank: z.ZodOptional<z.ZodObject<{
        holderName: z.ZodString;
        country: z.ZodString;
        accountIdentifier: z.ZodString;
        routing: z.ZodOptional<z.ZodString>;
        bankName: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        country: string;
        holderName: string;
        accountIdentifier: string;
        routing?: string | undefined;
        bankName?: string | undefined;
    }, {
        country: string;
        holderName: string;
        accountIdentifier: string;
        routing?: string | undefined;
        bankName?: string | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    currency: string;
    income: {
        source: "BUSINESS" | "OTHER" | "SALARY" | "RENTAL" | "INVESTMENT" | "PENSION" | "BENEFITS";
        monthlyMinor: number;
        verified?: boolean | undefined;
    }[];
    expenses: {
        housingMinor: number;
        utilitiesMinor: number;
        transportMinor: number;
        foodMinor: number;
        insuranceMinor: number;
        otherCommitmentsMinor: number;
        childcareMinor?: number | undefined;
    };
    liabilities: {
        kind: "MORTGAGE" | "OTHER" | "CREDIT_CARD" | "PERSONAL_LOAN" | "AUTO_LOAN" | "STUDENT_LOAN" | "OVERDRAFT" | "GUARANTEE";
        outstandingMinor: number;
        monthlyPaymentMinor: number;
        lender?: string | undefined;
        limitMinor?: number | undefined;
    }[];
    assets: {
        kind: "BUSINESS" | "OTHER" | "VEHICLE" | "SAVINGS" | "PROPERTY" | "INVESTMENTS";
        valueMinor: number;
        description?: string | undefined;
    }[];
    bank?: {
        country: string;
        holderName: string;
        accountIdentifier: string;
        routing?: string | undefined;
        bankName?: string | undefined;
    } | undefined;
    dependants?: number | undefined;
}, {
    currency: string;
    income: {
        source: "BUSINESS" | "OTHER" | "SALARY" | "RENTAL" | "INVESTMENT" | "PENSION" | "BENEFITS";
        monthlyMinor: number;
        verified?: boolean | undefined;
    }[];
    expenses: {
        housingMinor: number;
        utilitiesMinor: number;
        transportMinor: number;
        foodMinor: number;
        insuranceMinor: number;
        otherCommitmentsMinor: number;
        childcareMinor?: number | undefined;
    };
    liabilities: {
        kind: "MORTGAGE" | "OTHER" | "CREDIT_CARD" | "PERSONAL_LOAN" | "AUTO_LOAN" | "STUDENT_LOAN" | "OVERDRAFT" | "GUARANTEE";
        outstandingMinor: number;
        monthlyPaymentMinor: number;
        lender?: string | undefined;
        limitMinor?: number | undefined;
    }[];
    assets: {
        kind: "BUSINESS" | "OTHER" | "VEHICLE" | "SAVINGS" | "PROPERTY" | "INVESTMENTS";
        valueMinor: number;
        description?: string | undefined;
    }[];
    bank?: {
        country: string;
        holderName: string;
        accountIdentifier: string;
        routing?: string | undefined;
        bankName?: string | undefined;
    } | undefined;
    dependants?: number | undefined;
}>;
export declare const CreditAuthorizationSchema: z.ZodObject<{
    consentIds: z.ZodArray<z.ZodString, "many">;
    disclosureVersionId: z.ZodString;
    acknowledgedAt: z.ZodString;
    nationalIdentifierForCreditCheck: z.ZodOptional<z.ZodObject<{
        type: z.ZodString;
        value: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        type: string;
        value: string;
    }, {
        type: string;
        value: string;
    }>>;
}, "strip", z.ZodTypeAny, {
    consentIds: string[];
    disclosureVersionId: string;
    acknowledgedAt: string;
    nationalIdentifierForCreditCheck?: {
        type: string;
        value: string;
    } | undefined;
}, {
    consentIds: string[];
    disclosureVersionId: string;
    acknowledgedAt: string;
    nationalIdentifierForCreditCheck?: {
        type: string;
        value: string;
    } | undefined;
}>;
export declare const ComplianceChecksSchema: z.ZodObject<{
    pepDeclaration: z.ZodEnum<["NO", "YES_SELF", "YES_RELATIVE_OR_ASSOCIATE"]>;
    sourceOfFunds: z.ZodOptional<z.ZodString>;
    sourceOfWealth: z.ZodOptional<z.ZodString>;
    taxResidencyDeclared: z.ZodBoolean;
    actingOnOwnBehalf: z.ZodBoolean;
    purposeOfLoanConfirmed: z.ZodBoolean;
    pepDetails: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    pepDeclaration: "NO" | "YES_SELF" | "YES_RELATIVE_OR_ASSOCIATE";
    taxResidencyDeclared: boolean;
    actingOnOwnBehalf: boolean;
    purposeOfLoanConfirmed: boolean;
    sourceOfFunds?: string | undefined;
    sourceOfWealth?: string | undefined;
    pepDetails?: string | undefined;
}, {
    pepDeclaration: "NO" | "YES_SELF" | "YES_RELATIVE_OR_ASSOCIATE";
    taxResidencyDeclared: boolean;
    actingOnOwnBehalf: boolean;
    purposeOfLoanConfirmed: boolean;
    sourceOfFunds?: string | undefined;
    sourceOfWealth?: string | undefined;
    pepDetails?: string | undefined;
}>;
export declare const ReviewSchema: z.ZodObject<{
    confirmedAccurate: z.ZodLiteral<true>;
}, "strip", z.ZodTypeAny, {
    confirmedAccurate: true;
}, {
    confirmedAccurate: true;
}>;
export declare const SubmissionSchema: z.ZodObject<{
    agreementSignatureId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    agreementSignatureId: string;
}, {
    agreementSignatureId: string;
}>;
/** The asset(s) the customer is offering as security. Assets are declared in the collateral registry; the step records which ones back this application. */
export declare const CollateralStepSchema: z.ZodObject<{
    assetIds: z.ZodArray<z.ZodString, "many">;
}, "strip", z.ZodTypeAny, {
    assetIds: string[];
}, {
    assetIds: string[];
}>;
/** Stores only bank-link metadata. Credentials and transaction data must never be submitted here. */
export declare const BankLinkSchema: z.ZodObject<{
    country: z.ZodString;
    bank: z.ZodString;
    bankName: z.ZodString;
    linkedAt: z.ZodString;
    accountMask: z.ZodOptional<z.ZodString>;
    referenceId: z.ZodOptional<z.ZodString>;
    simulated: z.ZodLiteral<true>;
}, "strip", z.ZodTypeAny, {
    bank: string;
    country: string;
    bankName: string;
    linkedAt: string;
    simulated: true;
    accountMask?: string | undefined;
    referenceId?: string | undefined;
}, {
    bank: string;
    country: string;
    bankName: string;
    linkedAt: string;
    simulated: true;
    accountMask?: string | undefined;
    referenceId?: string | undefined;
}>;
/** Is an asset needed? Always for secured products; otherwise when the amount is above the product's threshold. */
export declare function collateralRequirement(cfg: {
    secured?: boolean;
    collateralThresholdMinor?: number | null;
}, amountMinor: number): {
    required: boolean;
    reason: 'SECURED_PRODUCT' | 'ABOVE_THRESHOLD' | null;
};
export declare const STEP_SCHEMAS: {
    readonly LOAN_SELECTION: z.ZodObject<{
        country: z.ZodString;
        region: z.ZodOptional<z.ZodString>;
        category: z.ZodEnum<["PERSONAL", "BUSINESS", "MORTGAGE", "ASSET_BACKED", "EDUCATION", "INSTITUTIONAL"]>;
        productId: z.ZodString;
        amountMinor: z.ZodNumber;
        currency: z.ZodString;
        purpose: z.ZodString;
        termPeriods: z.ZodNumber;
        frequency: z.ZodEnum<["WEEKLY", "BIWEEKLY", "FOUR_WEEKLY", "SEMI_MONTHLY", "MONTHLY", "QUARTERLY", "SEMI_ANNUAL", "ANNUAL"]>;
        repeatBorrower: z.ZodOptional<z.ZodBoolean>;
        refinancesLoanId: z.ZodOptional<z.ZodString>;
        applicantType: z.ZodDefault<z.ZodEnum<["INDIVIDUAL", "BUSINESS"]>>;
        businessId: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        category: "PERSONAL" | "BUSINESS" | "MORTGAGE" | "ASSET_BACKED" | "EDUCATION" | "INSTITUTIONAL";
        country: string;
        productId: string;
        amountMinor: number;
        termPeriods: number;
        frequency: "WEEKLY" | "BIWEEKLY" | "FOUR_WEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | "QUARTERLY" | "SEMI_ANNUAL" | "ANNUAL";
        currency: string;
        purpose: string;
        applicantType: "BUSINESS" | "INDIVIDUAL";
        region?: string | undefined;
        repeatBorrower?: boolean | undefined;
        refinancesLoanId?: string | undefined;
        businessId?: string | undefined;
    }, {
        category: "PERSONAL" | "BUSINESS" | "MORTGAGE" | "ASSET_BACKED" | "EDUCATION" | "INSTITUTIONAL";
        country: string;
        productId: string;
        amountMinor: number;
        termPeriods: number;
        frequency: "WEEKLY" | "BIWEEKLY" | "FOUR_WEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | "QUARTERLY" | "SEMI_ANNUAL" | "ANNUAL";
        currency: string;
        purpose: string;
        region?: string | undefined;
        repeatBorrower?: boolean | undefined;
        refinancesLoanId?: string | undefined;
        applicantType?: "BUSINESS" | "INDIVIDUAL" | undefined;
        businessId?: string | undefined;
    }>;
    readonly PERSONAL_PROFILE: z.ZodObject<{
        legalFirstName: z.ZodString;
        middleName: z.ZodOptional<z.ZodString>;
        legalLastName: z.ZodString;
        previousNames: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        dateOfBirth: z.ZodString;
        countryOfBirth: z.ZodOptional<z.ZodString>;
        citizenships: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        countryOfResidence: z.ZodString;
        gender: z.ZodOptional<z.ZodString>;
        maritalStatus: z.ZodOptional<z.ZodString>;
        residentialStatus: z.ZodEnum<["CITIZEN", "PERMANENT_RESIDENT", "TEMPORARY_RESIDENT", "OTHER"]>;
        preferredLanguage: z.ZodString;
        taxResidencies: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        secondaryEmail: z.ZodOptional<z.ZodString>;
        alternativePhone: z.ZodOptional<z.ZodString>;
        mailingAddress: z.ZodOptional<z.ZodObject<{
            line1: z.ZodString;
            line2: z.ZodOptional<z.ZodString>;
            unit: z.ZodOptional<z.ZodString>;
            city: z.ZodString;
            region: z.ZodOptional<z.ZodString>;
            postalCode: z.ZodString;
            country: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        }, {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        }>>;
    }, "strip", z.ZodTypeAny, {
        preferredLanguage: string;
        legalFirstName: string;
        legalLastName: string;
        dateOfBirth: string;
        countryOfResidence: string;
        residentialStatus: "OTHER" | "CITIZEN" | "PERMANENT_RESIDENT" | "TEMPORARY_RESIDENT";
        middleName?: string | undefined;
        previousNames?: string[] | undefined;
        countryOfBirth?: string | undefined;
        citizenships?: string[] | undefined;
        gender?: string | undefined;
        maritalStatus?: string | undefined;
        taxResidencies?: string[] | undefined;
        secondaryEmail?: string | undefined;
        alternativePhone?: string | undefined;
        mailingAddress?: {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        } | undefined;
    }, {
        preferredLanguage: string;
        legalFirstName: string;
        legalLastName: string;
        dateOfBirth: string;
        countryOfResidence: string;
        residentialStatus: "OTHER" | "CITIZEN" | "PERMANENT_RESIDENT" | "TEMPORARY_RESIDENT";
        middleName?: string | undefined;
        previousNames?: string[] | undefined;
        countryOfBirth?: string | undefined;
        citizenships?: string[] | undefined;
        gender?: string | undefined;
        maritalStatus?: string | undefined;
        taxResidencies?: string[] | undefined;
        secondaryEmail?: string | undefined;
        alternativePhone?: string | undefined;
        mailingAddress?: {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        } | undefined;
    }>;
    readonly RESIDENCY: z.ZodObject<{
        address: z.ZodObject<{
            line1: z.ZodString;
            line2: z.ZodOptional<z.ZodString>;
            unit: z.ZodOptional<z.ZodString>;
            city: z.ZodString;
            region: z.ZodOptional<z.ZodString>;
            postalCode: z.ZodString;
            country: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        }, {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        }>;
        residentSince: z.ZodString;
        tenure: z.ZodOptional<z.ZodEnum<["OWNER", "MORTGAGED", "RENTING", "LIVING_WITH_FAMILY", "OTHER"]>>;
        previousAddress: z.ZodOptional<z.ZodObject<{
            line1: z.ZodString;
            line2: z.ZodOptional<z.ZodString>;
            unit: z.ZodOptional<z.ZodString>;
            city: z.ZodString;
            region: z.ZodOptional<z.ZodString>;
            postalCode: z.ZodString;
            country: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        }, {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        }>>;
        proofDocumentIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        address: {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        };
        residentSince: string;
        tenure?: "OTHER" | "OWNER" | "MORTGAGED" | "RENTING" | "LIVING_WITH_FAMILY" | undefined;
        previousAddress?: {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        } | undefined;
        proofDocumentIds?: string[] | undefined;
    }, {
        address: {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        };
        residentSince: string;
        tenure?: "OTHER" | "OWNER" | "MORTGAGED" | "RENTING" | "LIVING_WITH_FAMILY" | undefined;
        previousAddress?: {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        } | undefined;
        proofDocumentIds?: string[] | undefined;
    }>;
    readonly IDENTITY: z.ZodEffects<z.ZodObject<{
        documentType: z.ZodEnum<["PASSPORT", "NATIONAL_ID_CARD", "DRIVING_LICENCE", "RESIDENCE_PERMIT", "STATE_ID", "PROVINCIAL_ID"]>;
        documentNumber: z.ZodOptional<z.ZodString>;
        documentIssuingCountry: z.ZodOptional<z.ZodString>;
        documentExpiry: z.ZodOptional<z.ZodString>;
        documentIssueDate: z.ZodOptional<z.ZodString>;
        /** true ⇒ reuse the document number / national identifier already saved on this draft instead of asking for them again */
        keepExisting: z.ZodOptional<z.ZodBoolean>;
        frontDocumentId: z.ZodString;
        backDocumentId: z.ZodOptional<z.ZodString>;
        secondDocument: z.ZodOptional<z.ZodEffects<z.ZodObject<{
            documentType: z.ZodEnum<["PASSPORT", "NATIONAL_ID_CARD", "DRIVING_LICENCE", "RESIDENCE_PERMIT", "STATE_ID", "PROVINCIAL_ID"]>;
            /** Required unless `keepExisting` is true (the details already saved for this draft are reused, so the customer does not retype them). */
            documentNumber: z.ZodOptional<z.ZodString>;
            documentIssuingCountry: z.ZodOptional<z.ZodString>;
            documentExpiry: z.ZodOptional<z.ZodString>;
            documentIssueDate: z.ZodOptional<z.ZodString>;
            frontDocumentId: z.ZodString;
            backDocumentId: z.ZodOptional<z.ZodString>;
            keepExisting: z.ZodOptional<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
            frontDocumentId: string;
            documentNumber?: string | undefined;
            documentIssuingCountry?: string | undefined;
            documentExpiry?: string | undefined;
            documentIssueDate?: string | undefined;
            backDocumentId?: string | undefined;
            keepExisting?: boolean | undefined;
        }, {
            documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
            frontDocumentId: string;
            documentNumber?: string | undefined;
            documentIssuingCountry?: string | undefined;
            documentExpiry?: string | undefined;
            documentIssueDate?: string | undefined;
            backDocumentId?: string | undefined;
            keepExisting?: boolean | undefined;
        }>, {
            documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
            frontDocumentId: string;
            documentNumber?: string | undefined;
            documentIssuingCountry?: string | undefined;
            documentExpiry?: string | undefined;
            documentIssueDate?: string | undefined;
            backDocumentId?: string | undefined;
            keepExisting?: boolean | undefined;
        }, {
            documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
            frontDocumentId: string;
            documentNumber?: string | undefined;
            documentIssuingCountry?: string | undefined;
            documentExpiry?: string | undefined;
            documentIssueDate?: string | undefined;
            backDocumentId?: string | undefined;
            keepExisting?: boolean | undefined;
        }>>;
        selfieDocumentId: z.ZodString;
        biometricConsentId: z.ZodString;
        /** Stored with the facial check: the full recording and the screenshots taken at every stage. Never shown back to the customer. */
        livenessVideoDocumentId: z.ZodOptional<z.ZodString>;
        livenessFrameDocumentIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        /** Sensitive national identifier — accepted ONLY on this step, tokenised into the vault immediately */
        nationalIdentifier: z.ZodOptional<z.ZodObject<{
            type: z.ZodString;
            value: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            type: string;
            value: string;
        }, {
            type: string;
            value: string;
        }>>;
        mrzLines: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        selfieDocumentId: string;
        biometricConsentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
        secondDocument?: {
            documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
            frontDocumentId: string;
            documentNumber?: string | undefined;
            documentIssuingCountry?: string | undefined;
            documentExpiry?: string | undefined;
            documentIssueDate?: string | undefined;
            backDocumentId?: string | undefined;
            keepExisting?: boolean | undefined;
        } | undefined;
        livenessVideoDocumentId?: string | undefined;
        livenessFrameDocumentIds?: string[] | undefined;
        nationalIdentifier?: {
            type: string;
            value: string;
        } | undefined;
        mrzLines?: string[] | undefined;
    }, {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        selfieDocumentId: string;
        biometricConsentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
        secondDocument?: {
            documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
            frontDocumentId: string;
            documentNumber?: string | undefined;
            documentIssuingCountry?: string | undefined;
            documentExpiry?: string | undefined;
            documentIssueDate?: string | undefined;
            backDocumentId?: string | undefined;
            keepExisting?: boolean | undefined;
        } | undefined;
        livenessVideoDocumentId?: string | undefined;
        livenessFrameDocumentIds?: string[] | undefined;
        nationalIdentifier?: {
            type: string;
            value: string;
        } | undefined;
        mrzLines?: string[] | undefined;
    }>, {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        selfieDocumentId: string;
        biometricConsentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
        secondDocument?: {
            documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
            frontDocumentId: string;
            documentNumber?: string | undefined;
            documentIssuingCountry?: string | undefined;
            documentExpiry?: string | undefined;
            documentIssueDate?: string | undefined;
            backDocumentId?: string | undefined;
            keepExisting?: boolean | undefined;
        } | undefined;
        livenessVideoDocumentId?: string | undefined;
        livenessFrameDocumentIds?: string[] | undefined;
        nationalIdentifier?: {
            type: string;
            value: string;
        } | undefined;
        mrzLines?: string[] | undefined;
    }, {
        documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
        frontDocumentId: string;
        selfieDocumentId: string;
        biometricConsentId: string;
        documentNumber?: string | undefined;
        documentIssuingCountry?: string | undefined;
        documentExpiry?: string | undefined;
        documentIssueDate?: string | undefined;
        backDocumentId?: string | undefined;
        keepExisting?: boolean | undefined;
        secondDocument?: {
            documentType: "PASSPORT" | "NATIONAL_ID_CARD" | "DRIVING_LICENCE" | "RESIDENCE_PERMIT" | "STATE_ID" | "PROVINCIAL_ID";
            frontDocumentId: string;
            documentNumber?: string | undefined;
            documentIssuingCountry?: string | undefined;
            documentExpiry?: string | undefined;
            documentIssueDate?: string | undefined;
            backDocumentId?: string | undefined;
            keepExisting?: boolean | undefined;
        } | undefined;
        livenessVideoDocumentId?: string | undefined;
        livenessFrameDocumentIds?: string[] | undefined;
        nationalIdentifier?: {
            type: string;
            value: string;
        } | undefined;
        mrzLines?: string[] | undefined;
    }>;
    readonly EMPLOYMENT: z.ZodObject<{
        status: z.ZodEnum<["EMPLOYED", "SELF_EMPLOYED", "BUSINESS_OWNER", "RETIRED", "UNEMPLOYED", "STUDENT", "OTHER"]>;
        employmentType: z.ZodOptional<z.ZodEnum<["FULL_TIME", "PART_TIME", "CONTRACT", "TEMPORARY", "ZERO_HOURS", "OTHER"]>>;
        employerName: z.ZodOptional<z.ZodString>;
        employerAddress: z.ZodOptional<z.ZodObject<{
            line1: z.ZodString;
            line2: z.ZodOptional<z.ZodString>;
            unit: z.ZodOptional<z.ZodString>;
            city: z.ZodString;
            region: z.ZodOptional<z.ZodString>;
            postalCode: z.ZodString;
            country: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        }, {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        }>>;
        employerPhone: z.ZodOptional<z.ZodString>;
        jobTitle: z.ZodOptional<z.ZodString>;
        occupation: z.ZodOptional<z.ZodString>;
        industry: z.ZodOptional<z.ZodString>;
        startDate: z.ZodOptional<z.ZodString>;
        contractType: z.ZodOptional<z.ZodString>;
        grossAnnualIncomeMinor: z.ZodOptional<z.ZodNumber>;
        netMonthlyIncomeMinor: z.ZodOptional<z.ZodNumber>;
        salaryFrequency: z.ZodOptional<z.ZodEnum<["WEEKLY", "BIWEEKLY", "SEMI_MONTHLY", "MONTHLY"]>>;
        additionalIncomeMinor: z.ZodOptional<z.ZodNumber>;
        previousEmployer: z.ZodOptional<z.ZodObject<{
            name: z.ZodString;
            from: z.ZodString;
            to: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            name: string;
            from: string;
            to: string;
        }, {
            name: string;
            from: string;
            to: string;
        }>>;
        selfEmployed: z.ZodOptional<z.ZodObject<{
            businessName: z.ZodString;
            registrationNumber: z.ZodOptional<z.ZodString>;
            ownershipPct: z.ZodNumber;
            tradingSince: z.ZodString;
            annualRevenueMinor: z.ZodNumber;
            annualExpensesMinor: z.ZodNumber;
            netProfitMinor: z.ZodOptional<z.ZodNumber>;
            hasAccountant: z.ZodOptional<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            businessName: string;
            ownershipPct: number;
            tradingSince: string;
            annualRevenueMinor: number;
            annualExpensesMinor: number;
            registrationNumber?: string | undefined;
            netProfitMinor?: number | undefined;
            hasAccountant?: boolean | undefined;
        }, {
            businessName: string;
            ownershipPct: number;
            tradingSince: string;
            annualRevenueMinor: number;
            annualExpensesMinor: number;
            registrationNumber?: string | undefined;
            netProfitMinor?: number | undefined;
            hasAccountant?: boolean | undefined;
        }>>;
        retirementIncomeMinor: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        status: "EMPLOYED" | "SELF_EMPLOYED" | "BUSINESS_OWNER" | "RETIRED" | "UNEMPLOYED" | "STUDENT" | "OTHER";
        employmentType?: "OTHER" | "FULL_TIME" | "PART_TIME" | "CONTRACT" | "TEMPORARY" | "ZERO_HOURS" | undefined;
        employerName?: string | undefined;
        employerAddress?: {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        } | undefined;
        employerPhone?: string | undefined;
        jobTitle?: string | undefined;
        occupation?: string | undefined;
        industry?: string | undefined;
        startDate?: string | undefined;
        contractType?: string | undefined;
        grossAnnualIncomeMinor?: number | undefined;
        netMonthlyIncomeMinor?: number | undefined;
        salaryFrequency?: "WEEKLY" | "BIWEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | undefined;
        additionalIncomeMinor?: number | undefined;
        previousEmployer?: {
            name: string;
            from: string;
            to: string;
        } | undefined;
        selfEmployed?: {
            businessName: string;
            ownershipPct: number;
            tradingSince: string;
            annualRevenueMinor: number;
            annualExpensesMinor: number;
            registrationNumber?: string | undefined;
            netProfitMinor?: number | undefined;
            hasAccountant?: boolean | undefined;
        } | undefined;
        retirementIncomeMinor?: number | undefined;
    }, {
        status: "EMPLOYED" | "SELF_EMPLOYED" | "BUSINESS_OWNER" | "RETIRED" | "UNEMPLOYED" | "STUDENT" | "OTHER";
        employmentType?: "OTHER" | "FULL_TIME" | "PART_TIME" | "CONTRACT" | "TEMPORARY" | "ZERO_HOURS" | undefined;
        employerName?: string | undefined;
        employerAddress?: {
            country: string;
            line1: string;
            city: string;
            postalCode: string;
            region?: string | undefined;
            line2?: string | undefined;
            unit?: string | undefined;
        } | undefined;
        employerPhone?: string | undefined;
        jobTitle?: string | undefined;
        occupation?: string | undefined;
        industry?: string | undefined;
        startDate?: string | undefined;
        contractType?: string | undefined;
        grossAnnualIncomeMinor?: number | undefined;
        netMonthlyIncomeMinor?: number | undefined;
        salaryFrequency?: "WEEKLY" | "BIWEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | undefined;
        additionalIncomeMinor?: number | undefined;
        previousEmployer?: {
            name: string;
            from: string;
            to: string;
        } | undefined;
        selfEmployed?: {
            businessName: string;
            ownershipPct: number;
            tradingSince: string;
            annualRevenueMinor: number;
            annualExpensesMinor: number;
            registrationNumber?: string | undefined;
            netProfitMinor?: number | undefined;
            hasAccountant?: boolean | undefined;
        } | undefined;
        retirementIncomeMinor?: number | undefined;
    }>;
    readonly FINANCIAL_PROFILE: z.ZodObject<{
        currency: z.ZodString;
        income: z.ZodArray<z.ZodObject<{
            source: z.ZodEnum<["SALARY", "BUSINESS", "RENTAL", "INVESTMENT", "PENSION", "BENEFITS", "OTHER"]>;
            monthlyMinor: z.ZodNumber;
            verified: z.ZodOptional<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            source: "BUSINESS" | "OTHER" | "SALARY" | "RENTAL" | "INVESTMENT" | "PENSION" | "BENEFITS";
            monthlyMinor: number;
            verified?: boolean | undefined;
        }, {
            source: "BUSINESS" | "OTHER" | "SALARY" | "RENTAL" | "INVESTMENT" | "PENSION" | "BENEFITS";
            monthlyMinor: number;
            verified?: boolean | undefined;
        }>, "many">;
        expenses: z.ZodObject<{
            housingMinor: z.ZodNumber;
            utilitiesMinor: z.ZodNumber;
            transportMinor: z.ZodNumber;
            foodMinor: z.ZodNumber;
            insuranceMinor: z.ZodNumber;
            childcareMinor: z.ZodOptional<z.ZodNumber>;
            otherCommitmentsMinor: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            housingMinor: number;
            utilitiesMinor: number;
            transportMinor: number;
            foodMinor: number;
            insuranceMinor: number;
            otherCommitmentsMinor: number;
            childcareMinor?: number | undefined;
        }, {
            housingMinor: number;
            utilitiesMinor: number;
            transportMinor: number;
            foodMinor: number;
            insuranceMinor: number;
            otherCommitmentsMinor: number;
            childcareMinor?: number | undefined;
        }>;
        liabilities: z.ZodArray<z.ZodObject<{
            kind: z.ZodEnum<["CREDIT_CARD", "MORTGAGE", "PERSONAL_LOAN", "AUTO_LOAN", "STUDENT_LOAN", "OVERDRAFT", "GUARANTEE", "OTHER"]>;
            lender: z.ZodOptional<z.ZodString>;
            outstandingMinor: z.ZodNumber;
            monthlyPaymentMinor: z.ZodNumber;
            limitMinor: z.ZodOptional<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            kind: "MORTGAGE" | "OTHER" | "CREDIT_CARD" | "PERSONAL_LOAN" | "AUTO_LOAN" | "STUDENT_LOAN" | "OVERDRAFT" | "GUARANTEE";
            outstandingMinor: number;
            monthlyPaymentMinor: number;
            lender?: string | undefined;
            limitMinor?: number | undefined;
        }, {
            kind: "MORTGAGE" | "OTHER" | "CREDIT_CARD" | "PERSONAL_LOAN" | "AUTO_LOAN" | "STUDENT_LOAN" | "OVERDRAFT" | "GUARANTEE";
            outstandingMinor: number;
            monthlyPaymentMinor: number;
            lender?: string | undefined;
            limitMinor?: number | undefined;
        }>, "many">;
        assets: z.ZodArray<z.ZodObject<{
            kind: z.ZodEnum<["PROPERTY", "VEHICLE", "SAVINGS", "INVESTMENTS", "BUSINESS", "OTHER"]>;
            description: z.ZodOptional<z.ZodString>;
            valueMinor: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            kind: "BUSINESS" | "OTHER" | "VEHICLE" | "SAVINGS" | "PROPERTY" | "INVESTMENTS";
            valueMinor: number;
            description?: string | undefined;
        }, {
            kind: "BUSINESS" | "OTHER" | "VEHICLE" | "SAVINGS" | "PROPERTY" | "INVESTMENTS";
            valueMinor: number;
            description?: string | undefined;
        }>, "many">;
        dependants: z.ZodOptional<z.ZodNumber>;
        bank: z.ZodOptional<z.ZodObject<{
            holderName: z.ZodString;
            country: z.ZodString;
            accountIdentifier: z.ZodString;
            routing: z.ZodOptional<z.ZodString>;
            bankName: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            country: string;
            holderName: string;
            accountIdentifier: string;
            routing?: string | undefined;
            bankName?: string | undefined;
        }, {
            country: string;
            holderName: string;
            accountIdentifier: string;
            routing?: string | undefined;
            bankName?: string | undefined;
        }>>;
    }, "strip", z.ZodTypeAny, {
        currency: string;
        income: {
            source: "BUSINESS" | "OTHER" | "SALARY" | "RENTAL" | "INVESTMENT" | "PENSION" | "BENEFITS";
            monthlyMinor: number;
            verified?: boolean | undefined;
        }[];
        expenses: {
            housingMinor: number;
            utilitiesMinor: number;
            transportMinor: number;
            foodMinor: number;
            insuranceMinor: number;
            otherCommitmentsMinor: number;
            childcareMinor?: number | undefined;
        };
        liabilities: {
            kind: "MORTGAGE" | "OTHER" | "CREDIT_CARD" | "PERSONAL_LOAN" | "AUTO_LOAN" | "STUDENT_LOAN" | "OVERDRAFT" | "GUARANTEE";
            outstandingMinor: number;
            monthlyPaymentMinor: number;
            lender?: string | undefined;
            limitMinor?: number | undefined;
        }[];
        assets: {
            kind: "BUSINESS" | "OTHER" | "VEHICLE" | "SAVINGS" | "PROPERTY" | "INVESTMENTS";
            valueMinor: number;
            description?: string | undefined;
        }[];
        bank?: {
            country: string;
            holderName: string;
            accountIdentifier: string;
            routing?: string | undefined;
            bankName?: string | undefined;
        } | undefined;
        dependants?: number | undefined;
    }, {
        currency: string;
        income: {
            source: "BUSINESS" | "OTHER" | "SALARY" | "RENTAL" | "INVESTMENT" | "PENSION" | "BENEFITS";
            monthlyMinor: number;
            verified?: boolean | undefined;
        }[];
        expenses: {
            housingMinor: number;
            utilitiesMinor: number;
            transportMinor: number;
            foodMinor: number;
            insuranceMinor: number;
            otherCommitmentsMinor: number;
            childcareMinor?: number | undefined;
        };
        liabilities: {
            kind: "MORTGAGE" | "OTHER" | "CREDIT_CARD" | "PERSONAL_LOAN" | "AUTO_LOAN" | "STUDENT_LOAN" | "OVERDRAFT" | "GUARANTEE";
            outstandingMinor: number;
            monthlyPaymentMinor: number;
            lender?: string | undefined;
            limitMinor?: number | undefined;
        }[];
        assets: {
            kind: "BUSINESS" | "OTHER" | "VEHICLE" | "SAVINGS" | "PROPERTY" | "INVESTMENTS";
            valueMinor: number;
            description?: string | undefined;
        }[];
        bank?: {
            country: string;
            holderName: string;
            accountIdentifier: string;
            routing?: string | undefined;
            bankName?: string | undefined;
        } | undefined;
        dependants?: number | undefined;
    }>;
    readonly CREDIT_AUTHORIZATION: z.ZodObject<{
        consentIds: z.ZodArray<z.ZodString, "many">;
        disclosureVersionId: z.ZodString;
        acknowledgedAt: z.ZodString;
        nationalIdentifierForCreditCheck: z.ZodOptional<z.ZodObject<{
            type: z.ZodString;
            value: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            type: string;
            value: string;
        }, {
            type: string;
            value: string;
        }>>;
    }, "strip", z.ZodTypeAny, {
        consentIds: string[];
        disclosureVersionId: string;
        acknowledgedAt: string;
        nationalIdentifierForCreditCheck?: {
            type: string;
            value: string;
        } | undefined;
    }, {
        consentIds: string[];
        disclosureVersionId: string;
        acknowledgedAt: string;
        nationalIdentifierForCreditCheck?: {
            type: string;
            value: string;
        } | undefined;
    }>;
    readonly COLLATERAL: z.ZodObject<{
        assetIds: z.ZodArray<z.ZodString, "many">;
    }, "strip", z.ZodTypeAny, {
        assetIds: string[];
    }, {
        assetIds: string[];
    }>;
    readonly COMPLIANCE_CHECKS: z.ZodObject<{
        pepDeclaration: z.ZodEnum<["NO", "YES_SELF", "YES_RELATIVE_OR_ASSOCIATE"]>;
        sourceOfFunds: z.ZodOptional<z.ZodString>;
        sourceOfWealth: z.ZodOptional<z.ZodString>;
        taxResidencyDeclared: z.ZodBoolean;
        actingOnOwnBehalf: z.ZodBoolean;
        purposeOfLoanConfirmed: z.ZodBoolean;
        pepDetails: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        pepDeclaration: "NO" | "YES_SELF" | "YES_RELATIVE_OR_ASSOCIATE";
        taxResidencyDeclared: boolean;
        actingOnOwnBehalf: boolean;
        purposeOfLoanConfirmed: boolean;
        sourceOfFunds?: string | undefined;
        sourceOfWealth?: string | undefined;
        pepDetails?: string | undefined;
    }, {
        pepDeclaration: "NO" | "YES_SELF" | "YES_RELATIVE_OR_ASSOCIATE";
        taxResidencyDeclared: boolean;
        actingOnOwnBehalf: boolean;
        purposeOfLoanConfirmed: boolean;
        sourceOfFunds?: string | undefined;
        sourceOfWealth?: string | undefined;
        pepDetails?: string | undefined;
    }>;
    readonly REVIEW: z.ZodObject<{
        confirmedAccurate: z.ZodLiteral<true>;
    }, "strip", z.ZodTypeAny, {
        confirmedAccurate: true;
    }, {
        confirmedAccurate: true;
    }>;
};
export declare const ProductConfigSchema: z.ZodObject<{
    code: z.ZodString;
    productType: z.ZodString;
    name: z.ZodString;
    category: z.ZodEnum<["PERSONAL", "BUSINESS", "MORTGAGE", "ASSET_BACKED", "EDUCATION", "INSTITUTIONAL"]>;
    description: z.ZodOptional<z.ZodString>;
    countries: z.ZodArray<z.ZodString, "many">;
    regions: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodArray<z.ZodString, "many">>>;
    currency: z.ZodString;
    minAmountMinor: z.ZodNumber;
    maxAmountMinor: z.ZodNumber;
    minTermPeriods: z.ZodNumber;
    maxTermPeriods: z.ZodNumber;
    allowedFrequencies: z.ZodArray<z.ZodEnum<["WEEKLY", "BIWEEKLY", "FOUR_WEEKLY", "SEMI_MONTHLY", "MONTHLY", "QUARTERLY", "SEMI_ANNUAL", "ANNUAL"]>, "many">;
    repaymentStructure: z.ZodEnum<["INSTALLMENT", "INTEREST_ONLY_THEN_AMORTIZING", "BULLET", "REVOLVING_FACILITY", "INVOICE_ADVANCE", "REMITTANCE_BASED"]>;
    interestMethod: z.ZodEnum<["ANNUITY", "ANNUITY_ACTUAL_DAYS", "EQUAL_PRINCIPAL", "FLAT_RATE", "BULLET"]>;
    rateType: z.ZodEnum<["FIXED", "VARIABLE"]>;
    dayCount: z.ZodOptional<z.ZodEnum<["THIRTY_360_US", "THIRTY_E_360", "ACT_365", "ACT_360", "ACT_ACT"]>>;
    baseRatePct: z.ZodNumber;
    rateSpreadPct: z.ZodOptional<z.ZodNumber>;
    referenceRate: z.ZodOptional<z.ZodString>;
    interestOnlyPeriodsMax: z.ZodOptional<z.ZodNumber>;
    balloonAllowed: z.ZodDefault<z.ZodBoolean>;
    secured: z.ZodBoolean;
    collateralTypes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    maxLtvPct: z.ZodOptional<z.ZodNumber>;
    /** Unsecured loans ABOVE this amount (minor units) also need an asset declared. Leave empty for no threshold. */
    collateralThresholdMinor: z.ZodOptional<z.ZodNumber>;
    fees: z.ZodDefault<z.ZodArray<z.ZodObject<{
        code: z.ZodString;
        name: z.ZodString;
        kind: z.ZodEnum<["FIXED", "PERCENT_OF_PRINCIPAL", "RECURRING_PER_INSTALLMENT"]>;
        amountMinor: z.ZodOptional<z.ZodNumber>;
        pct: z.ZodOptional<z.ZodNumber>;
        timing: z.ZodEnum<["UPFRONT_DEDUCTED", "UPFRONT_PAID", "FINANCED", "RECURRING"]>;
        taxable: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        code: string;
        name: string;
        kind: "FIXED" | "PERCENT_OF_PRINCIPAL" | "RECURRING_PER_INSTALLMENT";
        timing: "UPFRONT_DEDUCTED" | "UPFRONT_PAID" | "FINANCED" | "RECURRING";
        taxable: boolean;
        amountMinor?: number | undefined;
        pct?: number | undefined;
    }, {
        code: string;
        name: string;
        kind: "FIXED" | "PERCENT_OF_PRINCIPAL" | "RECURRING_PER_INSTALLMENT";
        timing: "UPFRONT_DEDUCTED" | "UPFRONT_PAID" | "FINANCED" | "RECURRING";
        amountMinor?: number | undefined;
        pct?: number | undefined;
        taxable?: boolean | undefined;
    }>, "many">>;
    taxRatePct: z.ZodOptional<z.ZodNumber>;
    earlyRepayment: z.ZodObject<{
        allowed: z.ZodBoolean;
        feeType: z.ZodEnum<["NONE", "PCT_OF_PREPAID", "FIXED"]>;
        pct: z.ZodOptional<z.ZodNumber>;
        fixedMinor: z.ZodOptional<z.ZodNumber>;
        capMinor: z.ZodOptional<z.ZodNumber>;
        windowMonths: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        allowed: boolean;
        feeType: "FIXED" | "NONE" | "PCT_OF_PREPAID";
        pct?: number | undefined;
        fixedMinor?: number | undefined;
        capMinor?: number | undefined;
        windowMonths?: number | undefined;
    }, {
        allowed: boolean;
        feeType: "FIXED" | "NONE" | "PCT_OF_PREPAID";
        pct?: number | undefined;
        fixedMinor?: number | undefined;
        capMinor?: number | undefined;
        windowMonths?: number | undefined;
    }>;
    lateFee: z.ZodObject<{
        type: z.ZodEnum<["NONE", "FIXED", "PCT_OF_OVERDUE"]>;
        fixedMinor: z.ZodOptional<z.ZodNumber>;
        pct: z.ZodOptional<z.ZodNumber>;
        capMinor: z.ZodOptional<z.ZodNumber>;
        graceDays: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        type: "FIXED" | "NONE" | "PCT_OF_OVERDUE";
        pct?: number | undefined;
        fixedMinor?: number | undefined;
        capMinor?: number | undefined;
        graceDays?: number | undefined;
    }, {
        type: "FIXED" | "NONE" | "PCT_OF_OVERDUE";
        pct?: number | undefined;
        fixedMinor?: number | undefined;
        capMinor?: number | undefined;
        graceDays?: number | undefined;
    }>;
    allocationOrder: z.ZodArray<z.ZodEnum<["PENALTY", "FEE", "TAX", "INTEREST", "PRINCIPAL"]>, "many">;
    eligibility: z.ZodOptional<z.ZodType<any, z.ZodTypeDef, any>>;
    creditThresholds: z.ZodOptional<z.ZodObject<{
        minCreditScore: z.ZodOptional<z.ZodNumber>;
        maxFraudScore: z.ZodOptional<z.ZodNumber>;
        minIdentityConfidence: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        minCreditScore?: number | undefined;
        maxFraudScore?: number | undefined;
        minIdentityConfidence?: number | undefined;
    }, {
        minCreditScore?: number | undefined;
        maxFraudScore?: number | undefined;
        minIdentityConfidence?: number | undefined;
    }>>;
    affordabilityPolicy: z.ZodOptional<z.ZodObject<{
        maxDtiPct: z.ZodOptional<z.ZodNumber>;
        maxPaymentToIncomePct: z.ZodOptional<z.ZodNumber>;
        minDisposableAfterLoanMinor: z.ZodOptional<z.ZodNumber>;
        minResidualIncomeMinor: z.ZodOptional<z.ZodNumber>;
        maxLtvPct: z.ZodOptional<z.ZodNumber>;
        stressScenarios: z.ZodOptional<z.ZodArray<z.ZodObject<{
            name: z.ZodString;
            rateShockPctPoints: z.ZodOptional<z.ZodNumber>;
            incomeShockPct: z.ZodOptional<z.ZodNumber>;
            expenseShockPct: z.ZodOptional<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            name: string;
            rateShockPctPoints?: number | undefined;
            incomeShockPct?: number | undefined;
            expenseShockPct?: number | undefined;
        }, {
            name: string;
            rateShockPctPoints?: number | undefined;
            incomeShockPct?: number | undefined;
            expenseShockPct?: number | undefined;
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
        maxLtvPct?: number | undefined;
        maxDtiPct?: number | undefined;
        maxPaymentToIncomePct?: number | undefined;
        minDisposableAfterLoanMinor?: number | undefined;
        minResidualIncomeMinor?: number | undefined;
        stressScenarios?: {
            name: string;
            rateShockPctPoints?: number | undefined;
            incomeShockPct?: number | undefined;
            expenseShockPct?: number | undefined;
        }[] | undefined;
    }, {
        maxLtvPct?: number | undefined;
        maxDtiPct?: number | undefined;
        maxPaymentToIncomePct?: number | undefined;
        minDisposableAfterLoanMinor?: number | undefined;
        minResidualIncomeMinor?: number | undefined;
        stressScenarios?: {
            name: string;
            rateShockPctPoints?: number | undefined;
            incomeShockPct?: number | undefined;
            expenseShockPct?: number | undefined;
        }[] | undefined;
    }>>;
    approvalAuthority: z.ZodDefault<z.ZodEnum<["AUTOMATED_STANDARD", "UNDERWRITER", "SENIOR_UNDERWRITER", "BUSINESS_CREDIT", "MORTGAGE_UNDERWRITING"]>>;
    automatedDecisioningAllowed: z.ZodDefault<z.ZodBoolean>;
    delinquencyPolicy: z.ZodObject<{
        dueSoonDays: z.ZodNumber;
        pastDueFromDays: z.ZodNumber;
        delinquentFromDays: z.ZodNumber;
        defaultFromDays: z.ZodNumber;
        legalReviewFromDays: z.ZodOptional<z.ZodNumber>;
        chargeOffFromDays: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        dueSoonDays: number;
        pastDueFromDays: number;
        delinquentFromDays: number;
        defaultFromDays: number;
        legalReviewFromDays?: number | undefined;
        chargeOffFromDays?: number | undefined;
    }, {
        dueSoonDays: number;
        pastDueFromDays: number;
        delinquentFromDays: number;
        defaultFromDays: number;
        legalReviewFromDays?: number | undefined;
        chargeOffFromDays?: number | undefined;
    }>;
    hardshipPolicy: z.ZodObject<{
        enabled: z.ZodBoolean;
        options: z.ZodArray<z.ZodEnum<["PAYMENT_HOLIDAY", "REDUCED_PAYMENTS", "TERM_EXTENSION", "INTEREST_FREEZE", "RESTRUCTURE"]>, "many">;
        maxHolidayMonths: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        options: ("PAYMENT_HOLIDAY" | "REDUCED_PAYMENTS" | "TERM_EXTENSION" | "INTEREST_FREEZE" | "RESTRUCTURE")[];
        enabled: boolean;
        maxHolidayMonths?: number | undefined;
    }, {
        options: ("PAYMENT_HOLIDAY" | "REDUCED_PAYMENTS" | "TERM_EXTENSION" | "INTEREST_FREEZE" | "RESTRUCTURE")[];
        enabled: boolean;
        maxHolidayMonths?: number | undefined;
    }>;
    requiredDocuments: z.ZodDefault<z.ZodArray<z.ZodObject<{
        kind: z.ZodEnum<["GOVERNMENT_ID_FRONT", "GOVERNMENT_ID_BACK", "SELFIE_LIVENESS", "SELFIE_LIVENESS_VIDEO", "COLLATERAL_PHOTO", "COLLATERAL_DOCUMENT", "PROOF_OF_ADDRESS", "PAYSLIP", "EMPLOYMENT_LETTER", "BANK_STATEMENT", "TAX_RETURN", "TAX_ASSESSMENT", "AUDITED_FINANCIALS", "BUSINESS_FINANCIALS", "PENSION_STATEMENT", "RENTAL_INCOME_RECORD", "EXISTING_LOAN_STATEMENT", "PROPERTY_OWNERSHIP", "INVESTMENT_STATEMENT", "VALUATION_REPORT", "INSURANCE_CERTIFICATE", "COMPANY_REGISTRATION", "BENEFICIAL_OWNERSHIP_DECLARATION", "INVOICE", "PURCHASE_QUOTE", "ENROLMENT_LETTER", "SIGNED_AGREEMENT", "OTHER"]>;
        when: z.ZodOptional<z.ZodType<any, z.ZodTypeDef, any>>;
        reason: z.ZodString;
        optional: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        kind: "OTHER" | "GOVERNMENT_ID_FRONT" | "GOVERNMENT_ID_BACK" | "SELFIE_LIVENESS" | "SELFIE_LIVENESS_VIDEO" | "COLLATERAL_PHOTO" | "COLLATERAL_DOCUMENT" | "PROOF_OF_ADDRESS" | "PAYSLIP" | "EMPLOYMENT_LETTER" | "BANK_STATEMENT" | "TAX_RETURN" | "TAX_ASSESSMENT" | "AUDITED_FINANCIALS" | "BUSINESS_FINANCIALS" | "PENSION_STATEMENT" | "RENTAL_INCOME_RECORD" | "EXISTING_LOAN_STATEMENT" | "PROPERTY_OWNERSHIP" | "INVESTMENT_STATEMENT" | "VALUATION_REPORT" | "INSURANCE_CERTIFICATE" | "COMPANY_REGISTRATION" | "BENEFICIAL_OWNERSHIP_DECLARATION" | "INVOICE" | "PURCHASE_QUOTE" | "ENROLMENT_LETTER" | "SIGNED_AGREEMENT";
        reason: string;
        optional: boolean;
        when?: any;
    }, {
        kind: "OTHER" | "GOVERNMENT_ID_FRONT" | "GOVERNMENT_ID_BACK" | "SELFIE_LIVENESS" | "SELFIE_LIVENESS_VIDEO" | "COLLATERAL_PHOTO" | "COLLATERAL_DOCUMENT" | "PROOF_OF_ADDRESS" | "PAYSLIP" | "EMPLOYMENT_LETTER" | "BANK_STATEMENT" | "TAX_RETURN" | "TAX_ASSESSMENT" | "AUDITED_FINANCIALS" | "BUSINESS_FINANCIALS" | "PENSION_STATEMENT" | "RENTAL_INCOME_RECORD" | "EXISTING_LOAN_STATEMENT" | "PROPERTY_OWNERSHIP" | "INVESTMENT_STATEMENT" | "VALUATION_REPORT" | "INSURANCE_CERTIFICATE" | "COMPANY_REGISTRATION" | "BENEFICIAL_OWNERSHIP_DECLARATION" | "INVOICE" | "PURCHASE_QUOTE" | "ENROLMENT_LETTER" | "SIGNED_AGREEMENT";
        reason: string;
        when?: any;
        optional?: boolean | undefined;
    }>, "many">>;
    disclosureTemplateKey: z.ZodOptional<z.ZodString>;
    agreementTemplateKey: z.ZodOptional<z.ZodString>;
    offerValidityDays: z.ZodDefault<z.ZodNumber>;
    coolingOffDays: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    code: string;
    name: string;
    category: "PERSONAL" | "BUSINESS" | "MORTGAGE" | "ASSET_BACKED" | "EDUCATION" | "INSTITUTIONAL";
    secured: boolean;
    currency: string;
    productType: string;
    countries: string[];
    minAmountMinor: number;
    maxAmountMinor: number;
    minTermPeriods: number;
    maxTermPeriods: number;
    allowedFrequencies: ("WEEKLY" | "BIWEEKLY" | "FOUR_WEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | "QUARTERLY" | "SEMI_ANNUAL" | "ANNUAL")[];
    repaymentStructure: "BULLET" | "INSTALLMENT" | "INTEREST_ONLY_THEN_AMORTIZING" | "REVOLVING_FACILITY" | "INVOICE_ADVANCE" | "REMITTANCE_BASED";
    interestMethod: "ANNUITY" | "ANNUITY_ACTUAL_DAYS" | "EQUAL_PRINCIPAL" | "FLAT_RATE" | "BULLET";
    rateType: "FIXED" | "VARIABLE";
    baseRatePct: number;
    balloonAllowed: boolean;
    fees: {
        code: string;
        name: string;
        kind: "FIXED" | "PERCENT_OF_PRINCIPAL" | "RECURRING_PER_INSTALLMENT";
        timing: "UPFRONT_DEDUCTED" | "UPFRONT_PAID" | "FINANCED" | "RECURRING";
        taxable: boolean;
        amountMinor?: number | undefined;
        pct?: number | undefined;
    }[];
    earlyRepayment: {
        allowed: boolean;
        feeType: "FIXED" | "NONE" | "PCT_OF_PREPAID";
        pct?: number | undefined;
        fixedMinor?: number | undefined;
        capMinor?: number | undefined;
        windowMonths?: number | undefined;
    };
    lateFee: {
        type: "FIXED" | "NONE" | "PCT_OF_OVERDUE";
        pct?: number | undefined;
        fixedMinor?: number | undefined;
        capMinor?: number | undefined;
        graceDays?: number | undefined;
    };
    allocationOrder: ("PENALTY" | "FEE" | "TAX" | "INTEREST" | "PRINCIPAL")[];
    approvalAuthority: "UNDERWRITER" | "SENIOR_UNDERWRITER" | "AUTOMATED_STANDARD" | "BUSINESS_CREDIT" | "MORTGAGE_UNDERWRITING";
    automatedDecisioningAllowed: boolean;
    delinquencyPolicy: {
        dueSoonDays: number;
        pastDueFromDays: number;
        delinquentFromDays: number;
        defaultFromDays: number;
        legalReviewFromDays?: number | undefined;
        chargeOffFromDays?: number | undefined;
    };
    hardshipPolicy: {
        options: ("PAYMENT_HOLIDAY" | "REDUCED_PAYMENTS" | "TERM_EXTENSION" | "INTEREST_FREEZE" | "RESTRUCTURE")[];
        enabled: boolean;
        maxHolidayMonths?: number | undefined;
    };
    requiredDocuments: {
        kind: "OTHER" | "GOVERNMENT_ID_FRONT" | "GOVERNMENT_ID_BACK" | "SELFIE_LIVENESS" | "SELFIE_LIVENESS_VIDEO" | "COLLATERAL_PHOTO" | "COLLATERAL_DOCUMENT" | "PROOF_OF_ADDRESS" | "PAYSLIP" | "EMPLOYMENT_LETTER" | "BANK_STATEMENT" | "TAX_RETURN" | "TAX_ASSESSMENT" | "AUDITED_FINANCIALS" | "BUSINESS_FINANCIALS" | "PENSION_STATEMENT" | "RENTAL_INCOME_RECORD" | "EXISTING_LOAN_STATEMENT" | "PROPERTY_OWNERSHIP" | "INVESTMENT_STATEMENT" | "VALUATION_REPORT" | "INSURANCE_CERTIFICATE" | "COMPANY_REGISTRATION" | "BENEFICIAL_OWNERSHIP_DECLARATION" | "INVOICE" | "PURCHASE_QUOTE" | "ENROLMENT_LETTER" | "SIGNED_AGREEMENT";
        reason: string;
        optional: boolean;
        when?: any;
    }[];
    offerValidityDays: number;
    collateralTypes?: string[] | undefined;
    description?: string | undefined;
    regions?: Record<string, string[]> | undefined;
    dayCount?: "THIRTY_360_US" | "THIRTY_E_360" | "ACT_365" | "ACT_360" | "ACT_ACT" | undefined;
    rateSpreadPct?: number | undefined;
    referenceRate?: string | undefined;
    interestOnlyPeriodsMax?: number | undefined;
    maxLtvPct?: number | undefined;
    collateralThresholdMinor?: number | undefined;
    taxRatePct?: number | undefined;
    eligibility?: any;
    creditThresholds?: {
        minCreditScore?: number | undefined;
        maxFraudScore?: number | undefined;
        minIdentityConfidence?: number | undefined;
    } | undefined;
    affordabilityPolicy?: {
        maxLtvPct?: number | undefined;
        maxDtiPct?: number | undefined;
        maxPaymentToIncomePct?: number | undefined;
        minDisposableAfterLoanMinor?: number | undefined;
        minResidualIncomeMinor?: number | undefined;
        stressScenarios?: {
            name: string;
            rateShockPctPoints?: number | undefined;
            incomeShockPct?: number | undefined;
            expenseShockPct?: number | undefined;
        }[] | undefined;
    } | undefined;
    disclosureTemplateKey?: string | undefined;
    agreementTemplateKey?: string | undefined;
    coolingOffDays?: number | undefined;
}, {
    code: string;
    name: string;
    category: "PERSONAL" | "BUSINESS" | "MORTGAGE" | "ASSET_BACKED" | "EDUCATION" | "INSTITUTIONAL";
    secured: boolean;
    currency: string;
    productType: string;
    countries: string[];
    minAmountMinor: number;
    maxAmountMinor: number;
    minTermPeriods: number;
    maxTermPeriods: number;
    allowedFrequencies: ("WEEKLY" | "BIWEEKLY" | "FOUR_WEEKLY" | "SEMI_MONTHLY" | "MONTHLY" | "QUARTERLY" | "SEMI_ANNUAL" | "ANNUAL")[];
    repaymentStructure: "BULLET" | "INSTALLMENT" | "INTEREST_ONLY_THEN_AMORTIZING" | "REVOLVING_FACILITY" | "INVOICE_ADVANCE" | "REMITTANCE_BASED";
    interestMethod: "ANNUITY" | "ANNUITY_ACTUAL_DAYS" | "EQUAL_PRINCIPAL" | "FLAT_RATE" | "BULLET";
    rateType: "FIXED" | "VARIABLE";
    baseRatePct: number;
    earlyRepayment: {
        allowed: boolean;
        feeType: "FIXED" | "NONE" | "PCT_OF_PREPAID";
        pct?: number | undefined;
        fixedMinor?: number | undefined;
        capMinor?: number | undefined;
        windowMonths?: number | undefined;
    };
    lateFee: {
        type: "FIXED" | "NONE" | "PCT_OF_OVERDUE";
        pct?: number | undefined;
        fixedMinor?: number | undefined;
        capMinor?: number | undefined;
        graceDays?: number | undefined;
    };
    allocationOrder: ("PENALTY" | "FEE" | "TAX" | "INTEREST" | "PRINCIPAL")[];
    delinquencyPolicy: {
        dueSoonDays: number;
        pastDueFromDays: number;
        delinquentFromDays: number;
        defaultFromDays: number;
        legalReviewFromDays?: number | undefined;
        chargeOffFromDays?: number | undefined;
    };
    hardshipPolicy: {
        options: ("PAYMENT_HOLIDAY" | "REDUCED_PAYMENTS" | "TERM_EXTENSION" | "INTEREST_FREEZE" | "RESTRUCTURE")[];
        enabled: boolean;
        maxHolidayMonths?: number | undefined;
    };
    collateralTypes?: string[] | undefined;
    description?: string | undefined;
    regions?: Record<string, string[]> | undefined;
    dayCount?: "THIRTY_360_US" | "THIRTY_E_360" | "ACT_365" | "ACT_360" | "ACT_ACT" | undefined;
    rateSpreadPct?: number | undefined;
    referenceRate?: string | undefined;
    interestOnlyPeriodsMax?: number | undefined;
    balloonAllowed?: boolean | undefined;
    maxLtvPct?: number | undefined;
    collateralThresholdMinor?: number | undefined;
    fees?: {
        code: string;
        name: string;
        kind: "FIXED" | "PERCENT_OF_PRINCIPAL" | "RECURRING_PER_INSTALLMENT";
        timing: "UPFRONT_DEDUCTED" | "UPFRONT_PAID" | "FINANCED" | "RECURRING";
        amountMinor?: number | undefined;
        pct?: number | undefined;
        taxable?: boolean | undefined;
    }[] | undefined;
    taxRatePct?: number | undefined;
    eligibility?: any;
    creditThresholds?: {
        minCreditScore?: number | undefined;
        maxFraudScore?: number | undefined;
        minIdentityConfidence?: number | undefined;
    } | undefined;
    affordabilityPolicy?: {
        maxLtvPct?: number | undefined;
        maxDtiPct?: number | undefined;
        maxPaymentToIncomePct?: number | undefined;
        minDisposableAfterLoanMinor?: number | undefined;
        minResidualIncomeMinor?: number | undefined;
        stressScenarios?: {
            name: string;
            rateShockPctPoints?: number | undefined;
            incomeShockPct?: number | undefined;
            expenseShockPct?: number | undefined;
        }[] | undefined;
    } | undefined;
    approvalAuthority?: "UNDERWRITER" | "SENIOR_UNDERWRITER" | "AUTOMATED_STANDARD" | "BUSINESS_CREDIT" | "MORTGAGE_UNDERWRITING" | undefined;
    automatedDecisioningAllowed?: boolean | undefined;
    requiredDocuments?: {
        kind: "OTHER" | "GOVERNMENT_ID_FRONT" | "GOVERNMENT_ID_BACK" | "SELFIE_LIVENESS" | "SELFIE_LIVENESS_VIDEO" | "COLLATERAL_PHOTO" | "COLLATERAL_DOCUMENT" | "PROOF_OF_ADDRESS" | "PAYSLIP" | "EMPLOYMENT_LETTER" | "BANK_STATEMENT" | "TAX_RETURN" | "TAX_ASSESSMENT" | "AUDITED_FINANCIALS" | "BUSINESS_FINANCIALS" | "PENSION_STATEMENT" | "RENTAL_INCOME_RECORD" | "EXISTING_LOAN_STATEMENT" | "PROPERTY_OWNERSHIP" | "INVESTMENT_STATEMENT" | "VALUATION_REPORT" | "INSURANCE_CERTIFICATE" | "COMPANY_REGISTRATION" | "BENEFICIAL_OWNERSHIP_DECLARATION" | "INVOICE" | "PURCHASE_QUOTE" | "ENROLMENT_LETTER" | "SIGNED_AGREEMENT";
        reason: string;
        when?: any;
        optional?: boolean | undefined;
    }[] | undefined;
    disclosureTemplateKey?: string | undefined;
    agreementTemplateKey?: string | undefined;
    offerValidityDays?: number | undefined;
    coolingOffDays?: number | undefined;
}>;
export type ProductConfig = z.infer<typeof ProductConfigSchema>;
export declare const ConsentSchema: z.ZodObject<{
    purpose: z.ZodEnum<["CREDIT_REPORT_ACCESS", "IDENTITY_VERIFICATION", "BIOMETRIC_LIVENESS", "AUTOMATED_DECISIONING", "MARKETING_EMAIL", "MARKETING_SMS", "OPEN_BANKING_ACCESS", "DATA_SHARING_PARTNERS", "CROSS_BORDER_TRANSFER", "ELECTRONIC_COMMUNICATIONS"]>;
    granted: z.ZodBoolean;
    noticeVersionId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    purpose: "CREDIT_REPORT_ACCESS" | "IDENTITY_VERIFICATION" | "BIOMETRIC_LIVENESS" | "AUTOMATED_DECISIONING" | "MARKETING_EMAIL" | "MARKETING_SMS" | "OPEN_BANKING_ACCESS" | "DATA_SHARING_PARTNERS" | "CROSS_BORDER_TRANSFER" | "ELECTRONIC_COMMUNICATIONS";
    granted: boolean;
    noticeVersionId?: string | undefined;
}, {
    purpose: "CREDIT_REPORT_ACCESS" | "IDENTITY_VERIFICATION" | "BIOMETRIC_LIVENESS" | "AUTOMATED_DECISIONING" | "MARKETING_EMAIL" | "MARKETING_SMS" | "OPEN_BANKING_ACCESS" | "DATA_SHARING_PARTNERS" | "CROSS_BORDER_TRANSFER" | "ELECTRONIC_COMMUNICATIONS";
    granted: boolean;
    noticeVersionId?: string | undefined;
}>;
export declare const DsrSchema: z.ZodObject<{
    type: z.ZodEnum<["ACCESS", "CORRECTION", "PORTABILITY", "DELETION", "RESTRICTION", "OBJECTION", "AUTOMATED_DECISION_REVIEW"]>;
    details: z.ZodOptional<z.ZodString>;
    fields: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    type: "ACCESS" | "CORRECTION" | "PORTABILITY" | "DELETION" | "RESTRICTION" | "OBJECTION" | "AUTOMATED_DECISION_REVIEW";
    details?: string | undefined;
    fields?: string[] | undefined;
}, {
    type: "ACCESS" | "CORRECTION" | "PORTABILITY" | "DELETION" | "RESTRICTION" | "OBJECTION" | "AUTOMATED_DECISION_REVIEW";
    details?: string | undefined;
    fields?: string[] | undefined;
}>;
export declare const MessageSchema: z.ZodObject<{
    body: z.ZodString;
    applicationId: z.ZodOptional<z.ZodString>;
    loanId: z.ZodOptional<z.ZodString>;
    threadId: z.ZodOptional<z.ZodString>;
    subject: z.ZodOptional<z.ZodString>;
    attachmentDocumentIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    body: string;
    applicationId?: string | undefined;
    loanId?: string | undefined;
    threadId?: string | undefined;
    subject?: string | undefined;
    attachmentDocumentIds?: string[] | undefined;
}, {
    body: string;
    applicationId?: string | undefined;
    loanId?: string | undefined;
    threadId?: string | undefined;
    subject?: string | undefined;
    attachmentDocumentIds?: string[] | undefined;
}>;
export declare const ComplaintSchema: z.ZodObject<{
    category: z.ZodEnum<["PRODUCT", "SERVICE", "FEES_AND_CHARGES", "COLLECTIONS_CONDUCT", "PRIVACY", "DISCRIMINATION", "FRAUD_OR_SCAM", "OTHER"]>;
    description: z.ZodString;
    loanId: z.ZodOptional<z.ZodString>;
    applicationId: z.ZodOptional<z.ZodString>;
    vulnerable: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    category: "OTHER" | "PRODUCT" | "SERVICE" | "FEES_AND_CHARGES" | "COLLECTIONS_CONDUCT" | "PRIVACY" | "DISCRIMINATION" | "FRAUD_OR_SCAM";
    description: string;
    applicationId?: string | undefined;
    loanId?: string | undefined;
    vulnerable?: boolean | undefined;
}, {
    category: "OTHER" | "PRODUCT" | "SERVICE" | "FEES_AND_CHARGES" | "COLLECTIONS_CONDUCT" | "PRIVACY" | "DISCRIMINATION" | "FRAUD_OR_SCAM";
    description: string;
    applicationId?: string | undefined;
    loanId?: string | undefined;
    vulnerable?: boolean | undefined;
}>;
export declare const HardshipSchema: z.ZodObject<{
    loanId: z.ZodString;
    reasonCode: z.ZodEnum<["REDUCED_INCOME", "JOB_LOSS", "ILLNESS_OR_BEREAVEMENT", "INCREASED_EXPENSES", "DISASTER", "OTHER"]>;
    requestedRelief: z.ZodEnum<["PAYMENT_HOLIDAY", "REDUCED_PAYMENTS", "TERM_EXTENSION", "INTEREST_FREEZE", "RESTRUCTURE"]>;
    monthlyIncomeMinor: z.ZodOptional<z.ZodNumber>;
    monthlyExpensesMinor: z.ZodOptional<z.ZodNumber>;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    loanId: string;
    reasonCode: "OTHER" | "REDUCED_INCOME" | "JOB_LOSS" | "ILLNESS_OR_BEREAVEMENT" | "INCREASED_EXPENSES" | "DISASTER";
    requestedRelief: "PAYMENT_HOLIDAY" | "REDUCED_PAYMENTS" | "TERM_EXTENSION" | "INTEREST_FREEZE" | "RESTRUCTURE";
    monthlyIncomeMinor?: number | undefined;
    monthlyExpensesMinor?: number | undefined;
    notes?: string | undefined;
}, {
    loanId: string;
    reasonCode: "OTHER" | "REDUCED_INCOME" | "JOB_LOSS" | "ILLNESS_OR_BEREAVEMENT" | "INCREASED_EXPENSES" | "DISASTER";
    requestedRelief: "PAYMENT_HOLIDAY" | "REDUCED_PAYMENTS" | "TERM_EXTENSION" | "INTEREST_FREEZE" | "RESTRUCTURE";
    monthlyIncomeMinor?: number | undefined;
    monthlyExpensesMinor?: number | undefined;
    notes?: string | undefined;
}>;
export declare const PaymentIntentSchema: z.ZodObject<{
    loanId: z.ZodString;
    amountMinor: z.ZodNumber;
    intent: z.ZodDefault<z.ZodEnum<["REGULAR", "ADDITIONAL_PRINCIPAL", "EARLY_SETTLEMENT"]>>;
    idempotencyKey: z.ZodString;
    method: z.ZodDefault<z.ZodEnum<["BANK_TRANSFER", "DIRECT_DEBIT", "MANUAL_REFERENCE"]>>;
}, "strip", z.ZodTypeAny, {
    method: "BANK_TRANSFER" | "DIRECT_DEBIT" | "MANUAL_REFERENCE";
    amountMinor: number;
    loanId: string;
    intent: "REGULAR" | "ADDITIONAL_PRINCIPAL" | "EARLY_SETTLEMENT";
    idempotencyKey: string;
}, {
    amountMinor: number;
    loanId: string;
    idempotencyKey: string;
    method?: "BANK_TRANSFER" | "DIRECT_DEBIT" | "MANUAL_REFERENCE" | undefined;
    intent?: "REGULAR" | "ADDITIONAL_PRINCIPAL" | "EARLY_SETTLEMENT" | undefined;
}>;
export declare const AutopaySchema: z.ZodObject<{
    loanId: z.ZodString;
    enabled: z.ZodBoolean;
    mandateReference: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    enabled: boolean;
    loanId: string;
    mandateReference?: string | undefined;
}, {
    enabled: boolean;
    loanId: string;
    mandateReference?: string | undefined;
}>;
export declare const StaffCreateSchema: z.ZodObject<{
    email: z.ZodString;
    fullName: z.ZodString;
    roles: z.ZodArray<z.ZodString, "many">;
    countries: z.ZodArray<z.ZodString, "many">;
    specialisms: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    department: z.ZodOptional<z.ZodString>;
    managerId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    email: string;
    countries: string[];
    fullName: string;
    roles: string[];
    specialisms?: string[] | undefined;
    department?: string | undefined;
    managerId?: string | undefined;
}, {
    email: string;
    countries: string[];
    fullName: string;
    roles: string[];
    specialisms?: string[] | undefined;
    department?: string | undefined;
    managerId?: string | undefined;
}>;
export declare const DecisionSchema: z.ZodObject<{
    decision: z.ZodEnum<["APPROVE", "DECLINE", "REFER", "CONDITIONAL_APPROVE", "REQUEST_INFO"]>;
    reasonCodes: z.ZodArray<z.ZodString, "many">;
    rationale: z.ZodString;
    approvedAmountMinor: z.ZodOptional<z.ZodNumber>;
    approvedTermPeriods: z.ZodOptional<z.ZodNumber>;
    approvedRatePct: z.ZodOptional<z.ZodNumber>;
    conditions: z.ZodOptional<z.ZodArray<z.ZodObject<{
        code: z.ZodString;
        description: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        code: string;
        description: string;
    }, {
        code: string;
        description: string;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    decision: "APPROVE" | "DECLINE" | "REFER" | "CONDITIONAL_APPROVE" | "REQUEST_INFO";
    reasonCodes: string[];
    rationale: string;
    approvedAmountMinor?: number | undefined;
    approvedTermPeriods?: number | undefined;
    approvedRatePct?: number | undefined;
    conditions?: {
        code: string;
        description: string;
    }[] | undefined;
}, {
    decision: "APPROVE" | "DECLINE" | "REFER" | "CONDITIONAL_APPROVE" | "REQUEST_INFO";
    reasonCodes: string[];
    rationale: string;
    approvedAmountMinor?: number | undefined;
    approvedTermPeriods?: number | undefined;
    approvedRatePct?: number | undefined;
    conditions?: {
        code: string;
        description: string;
    }[] | undefined;
}>;
export declare const RevealSchema: z.ZodObject<{
    reason: z.ZodEnum<["identity_verification_review", "fraud_investigation", "regulatory_request", "credit_bureau_dispute", "legal_requirement"]>;
    note: z.ZodString;
}, "strip", z.ZodTypeAny, {
    reason: "identity_verification_review" | "fraud_investigation" | "regulatory_request" | "credit_bureau_dispute" | "legal_requirement";
    note: string;
}, {
    reason: "identity_verification_review" | "fraud_investigation" | "regulatory_request" | "credit_bureau_dispute" | "legal_requirement";
    note: string;
}>;
export declare const TwoPersonDecisionSchema: z.ZodObject<{
    approve: z.ZodBoolean;
    comment: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    approve: boolean;
    comment?: string | undefined;
}, {
    approve: boolean;
    comment?: string | undefined;
}>;
