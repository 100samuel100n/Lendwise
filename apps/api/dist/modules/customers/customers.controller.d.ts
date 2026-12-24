import { z } from 'zod';
import { CustomersService } from './customers.service';
import type { AuthContext, RequestMeta } from '../../common/types';
declare const BankSchema: z.ZodObject<{
    holderName: z.ZodString;
    country: z.ZodString;
    currency: z.ZodString;
    accountIdentifier: z.ZodString;
    routing: z.ZodOptional<z.ZodString>;
    bankName: z.ZodOptional<z.ZodString>;
    email: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    country: string;
    currency: string;
    holderName: string;
    accountIdentifier: string;
    email?: string | undefined;
    bankName?: string | undefined;
    routing?: string | undefined;
}, {
    country: string;
    currency: string;
    holderName: string;
    accountIdentifier: string;
    email?: string | undefined;
    bankName?: string | undefined;
    routing?: string | undefined;
}>;
declare const BusinessSchema: z.ZodObject<{
    legalName: z.ZodString;
    tradingName: z.ZodOptional<z.ZodString>;
    registrationNumber: z.ZodString;
    country: z.ZodString;
    region: z.ZodOptional<z.ZodString>;
    legalForm: z.ZodOptional<z.ZodString>;
    incorporationDate: z.ZodOptional<z.ZodString>;
    industry: z.ZodOptional<z.ZodString>;
    address: z.ZodOptional<z.ZodAny>;
}, "strip", z.ZodTypeAny, {
    country: string;
    registrationNumber: string;
    legalName: string;
    address?: any;
    region?: string | undefined;
    tradingName?: string | undefined;
    legalForm?: string | undefined;
    incorporationDate?: string | undefined;
    industry?: string | undefined;
}, {
    country: string;
    registrationNumber: string;
    legalName: string;
    address?: any;
    region?: string | undefined;
    tradingName?: string | undefined;
    legalForm?: string | undefined;
    incorporationDate?: string | undefined;
    industry?: string | undefined;
}>;
declare const MemberSchema: z.ZodObject<{
    email: z.ZodString;
    role: z.ZodEnum<["DIRECTOR", "BENEFICIAL_OWNER", "AUTHORISED_REPRESENTATIVE", "COMPANY_SECRETARY", "ACCOUNTANT"]>;
    ownershipPct: z.ZodOptional<z.ZodNumber>;
    isControlPerson: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    role: "DIRECTOR" | "BENEFICIAL_OWNER" | "AUTHORISED_REPRESENTATIVE" | "COMPANY_SECRETARY" | "ACCOUNTANT";
    email: string;
    ownershipPct?: number | undefined;
    isControlPerson?: boolean | undefined;
}, {
    role: "DIRECTOR" | "BENEFICIAL_OWNER" | "AUTHORISED_REPRESENTATIVE" | "COMPANY_SECRETARY" | "ACCOUNTANT";
    email: string;
    ownershipPct?: number | undefined;
    isControlPerson?: boolean | undefined;
}>;
export declare class CustomersController {
    private readonly svc;
    constructor(svc: CustomersService);
    profile(a: AuthContext): Promise<{
        identityRecords: {
            id: string;
            documentType: string;
            documentNumberMask: string | null;
            issuingCountry: string | null;
            expiryDate: Date | null;
            identifierType: string | null;
            identifierMask: string | null;
        }[];
        user: {
            email: string;
            emailVerifiedAt: Date | null;
            phone: string | null;
            phoneVerifiedAt: Date | null;
        };
        addresses: {
            region: string | null;
            id: string;
            createdAt: Date;
            country: string;
            customerId: string;
            kind: string;
            isCurrent: boolean;
            line1: string;
            line2: string | null;
            unit: string | null;
            city: string;
            postalCode: string;
            residentSince: Date | null;
            tenure: string | null;
            verificationStatus: import(".prisma/client").$Enums.VerificationStatus;
        }[];
        id: string;
        userId: string;
        createdAt: Date;
        preferredLanguage: string;
        updatedAt: Date;
        kind: string;
        legalFirstName: string | null;
        middleName: string | null;
        legalLastName: string | null;
        previousNames: import("@prisma/client/runtime/library").JsonValue | null;
        dateOfBirth: Date | null;
        countryOfBirth: string | null;
        citizenships: string[];
        countryOfResidence: string | null;
        gender: string | null;
        maritalStatus: string | null;
        residentialStatus: string | null;
        taxResidencies: string[];
        secondaryEmail: string | null;
        alternativePhone: string | null;
        identityStatus: import(".prisma/client").$Enums.VerificationStatus;
        addressStatus: import(".prisma/client").$Enums.VerificationStatus;
        vulnerable: boolean;
        deceasedAt: Date | null;
        restrictedProcessing: boolean;
    }>;
    update(b: any, a: AuthContext, m: RequestMeta): Promise<{
        id: string;
        userId: string;
        createdAt: Date;
        preferredLanguage: string;
        updatedAt: Date;
        kind: string;
        legalFirstName: string | null;
        middleName: string | null;
        legalLastName: string | null;
        previousNames: import("@prisma/client/runtime/library").JsonValue | null;
        dateOfBirth: Date | null;
        countryOfBirth: string | null;
        citizenships: string[];
        countryOfResidence: string | null;
        gender: string | null;
        maritalStatus: string | null;
        residentialStatus: string | null;
        taxResidencies: string[];
        secondaryEmail: string | null;
        alternativePhone: string | null;
        identityStatus: import(".prisma/client").$Enums.VerificationStatus;
        addressStatus: import(".prisma/client").$Enums.VerificationStatus;
        vulnerable: boolean;
        deceasedAt: Date | null;
        restrictedProcessing: boolean;
    }>;
    banks(a: AuthContext): Promise<{
        id: any;
        notificationEmail: any;
        holderName: any;
        country: any;
        currency: any;
        last4: any;
        bankName: any;
        status: any;
        cooldownUntil: any;
        verifiedAt: any;
    }[]>;
    addBank(b: z.infer<typeof BankSchema>, a: AuthContext, m: RequestMeta): Promise<{
        id: any;
        notificationEmail: any;
        holderName: any;
        country: any;
        currency: any;
        last4: any;
        bankName: any;
        status: any;
        cooldownUntil: any;
        verifiedAt: any;
    }>;
    rmBank(id: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    biz(a: AuthContext): import(".prisma/client").Prisma.PrismaPromise<({
        members: {
            id: string;
            role: import(".prisma/client").$Enums.BusinessRole;
            verificationStatus: import(".prisma/client").$Enums.VerificationStatus;
            invitedEmail: string | null;
            ownershipPct: import("@prisma/client/runtime/library").Decimal | null;
            isControlPerson: boolean;
        }[];
    } & {
        address: import("@prisma/client/runtime/library").JsonValue | null;
        region: string | null;
        id: string;
        createdAt: Date;
        country: string;
        createdBy: string;
        registrationNumber: string;
        legalName: string;
        tradingName: string | null;
        legalForm: string | null;
        incorporationDate: Date | null;
        industry: string | null;
        kybStatus: import(".prisma/client").$Enums.VerificationStatus;
    })[]>;
    createBiz(b: z.infer<typeof BusinessSchema>, a: AuthContext, m: RequestMeta): Promise<{
        address: import("@prisma/client/runtime/library").JsonValue | null;
        region: string | null;
        id: string;
        createdAt: Date;
        country: string;
        createdBy: string;
        registrationNumber: string;
        legalName: string;
        tradingName: string | null;
        legalForm: string | null;
        incorporationDate: Date | null;
        industry: string | null;
        kybStatus: import(".prisma/client").$Enums.VerificationStatus;
    }>;
    member(id: string, b: z.infer<typeof MemberSchema>, a: AuthContext): Promise<{
        id: string;
        role: import(".prisma/client").$Enums.BusinessRole;
        createdAt: Date;
        customerId: string | null;
        businessId: string;
        verificationStatus: import(".prisma/client").$Enums.VerificationStatus;
        invitedEmail: string | null;
        ownershipPct: import("@prisma/client/runtime/library").Decimal | null;
        isControlPerson: boolean;
        acceptedAt: Date | null;
    }>;
    search(q: string, a: AuthContext): Promise<{
        id: string;
        name: string;
        email: string;
        country: string | null;
        identityStatus: import(".prisma/client").$Enums.VerificationStatus;
        vulnerable: boolean;
    }[]>;
    view(id: string, a: AuthContext, m: RequestMeta): Promise<{
        user: {
            email: string;
            emailVerifiedAt: Date | null;
            phone: string | null;
            phoneVerifiedAt: Date | null;
        } | {
            email: string;
        };
        secondaryEmail: undefined;
        alternativePhone: undefined;
        identityRecords: {
            id: string;
            documentType: string;
            documentNumberMask: string | null;
            issuingCountry: string | null;
            expiryDate: Date | null;
            identifierType: string | null;
            identifierMask: string | null;
        }[];
        addresses: {
            region: string | null;
            id: string;
            createdAt: Date;
            country: string;
            customerId: string;
            kind: string;
            isCurrent: boolean;
            line1: string;
            line2: string | null;
            unit: string | null;
            city: string;
            postalCode: string;
            residentSince: Date | null;
            tenure: string | null;
            verificationStatus: import(".prisma/client").$Enums.VerificationStatus;
        }[];
        id: string;
        userId: string;
        createdAt: Date;
        preferredLanguage: string;
        updatedAt: Date;
        kind: string;
        legalFirstName: string | null;
        middleName: string | null;
        legalLastName: string | null;
        previousNames: import("@prisma/client/runtime/library").JsonValue | null;
        dateOfBirth: Date | null;
        countryOfBirth: string | null;
        citizenships: string[];
        countryOfResidence: string | null;
        gender: string | null;
        maritalStatus: string | null;
        residentialStatus: string | null;
        taxResidencies: string[];
        identityStatus: import(".prisma/client").$Enums.VerificationStatus;
        addressStatus: import(".prisma/client").$Enums.VerificationStatus;
        vulnerable: boolean;
        deceasedAt: Date | null;
        restrictedProcessing: boolean;
    }>;
    reveal(id: string, rid: string, b: {
        reason: string;
        note: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
        type?: undefined;
        value?: undefined;
        expiresInSec?: undefined;
        notice?: undefined;
    } | {
        pendingApproval: boolean;
        type: string | null;
        value: string;
        expiresInSec: number;
        notice: string;
        approvalRequestId?: undefined;
    }>;
    vuln(id: string, b: {
        active: boolean;
        category: string;
        note?: string;
        reviewAt?: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
}
export {};
