import { PrismaService } from '../../infrastructure/database/prisma.service';
import { VaultService } from '../../infrastructure/encryption/vault.service';
import { FieldEncryption } from '../../infrastructure/encryption/field-encryption.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { TwoPersonService } from '../authorization/two-person.service';
import { ComplianceService } from '../regulatory-config/compliance.service';
import { NotificationService } from '../notifications/notification.service';
import { BankVerificationPort } from '../../integrations/adapters';
import type { AuthContext, RequestMeta, Tx } from '../../common/types';
export declare class CustomersService {
    private readonly prisma;
    private readonly vault;
    private readonly fe;
    private readonly audit;
    private readonly policy;
    private readonly twoPerson;
    private readonly compliance;
    private readonly notify;
    private readonly bankVerify;
    constructor(prisma: PrismaService, vault: VaultService, fe: FieldEncryption, audit: AuditService, policy: PolicyService, twoPerson: TwoPersonService, compliance: ComplianceService, notify: NotificationService, bankVerify: BankVerificationPort);
    profile(customerId: string): Promise<{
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
    updateProfile(auth: AuthContext, meta: RequestMeta, customerId: string, d: Record<string, any>): Promise<{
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
    setAddress(tx: Tx | PrismaService, customerId: string, kind: 'RESIDENTIAL' | 'MAILING' | 'PREVIOUS', a: any, extra?: {
        residentSince?: string;
        tenure?: string;
    }): Promise<any>;
    /**
     * The ONLY place national identifiers enter the system. Collected at the identity step, format/checksum validated,
     * immediately tokenised into the separate vault DB, never stored/logged in clear anywhere else.
     */
    recordIdentity(auth: AuthContext | null, meta: RequestMeta, a: {
        customerId: string;
        applicationId?: string;
        country: string;
        category: string;
        region?: string | null;
        documentType: string;
        documentNumber: string;
        issuingCountry: string;
        expiryDate: string;
        issueDate?: string;
        nationalIdentifier?: {
            type: string;
            value: string;
        };
    }): Promise<{
        record: {
            id: string;
            createdAt: Date;
            country: string;
            customerId: string;
            applicationId: string | null;
            documentType: string;
            documentNumberToken: string | null;
            documentNumberMask: string | null;
            issuingCountry: string | null;
            issueDate: Date | null;
            expiryDate: Date | null;
            identifierType: string | null;
            identifierToken: string | null;
            identifierMask: string | null;
            identifierChecksumVerified: boolean;
        };
        identifierBlindIndex: string | null;
        documentBlindIndex: string;
    }>;
    /** Staff reveal of a clear identifier: permission + step-up + reason + SECOND PERSON approval + immutable audit BEFORE release. */
    revealIdentifier(auth: AuthContext, meta: RequestMeta, customerId: string, identityRecordId: string, reason: string, note: string): Promise<{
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
    addBankAccount(auth: AuthContext, meta: RequestMeta, customerId: string, a: {
        holderName: string;
        country: string;
        currency: string;
        accountIdentifier: string;
        routing?: string;
        bankName?: string;
        email?: string;
    }): Promise<{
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
    maskBank(b: any): {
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
    };
    listBankAccounts(customerId: string): Promise<{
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
    removeBankAccount(auth: AuthContext, meta: RequestMeta, customerId: string, id: string): Promise<void>;
    decryptBank(id: string): Promise<{
        account: string;
        routing?: string;
    }>;
    createBusiness(auth: AuthContext, meta: RequestMeta, customerId: string, b: {
        legalName: string;
        tradingName?: string;
        registrationNumber: string;
        country: string;
        region?: string;
        legalForm?: string;
        incorporationDate?: string;
        industry?: string;
        address?: any;
    }): Promise<{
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
    addBusinessMember(auth: AuthContext, businessId: string, m: {
        email: string;
        role: 'DIRECTOR' | 'BENEFICIAL_OWNER' | 'AUTHORISED_REPRESENTATIVE' | 'COMPANY_SECRETARY' | 'ACCOUNTANT';
        ownershipPct?: number;
        isControlPerson?: boolean;
    }): Promise<{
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
    myBusinesses(customerId: string): import(".prisma/client").Prisma.PrismaPromise<({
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
    search(auth: AuthContext, q: string, take: number): Promise<{
        id: string;
        name: string;
        email: string;
        country: string | null;
        identityStatus: import(".prisma/client").$Enums.VerificationStatus;
        vulnerable: boolean;
    }[]>;
    private maskEmail;
    staffView(auth: AuthContext, meta: RequestMeta, customerId: string): Promise<{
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
    setVulnerability(auth: AuthContext, meta: RequestMeta, customerId: string, a: {
        active: boolean;
        category: string;
        note?: string;
        reviewAt?: string;
    }): Promise<void>;
}
