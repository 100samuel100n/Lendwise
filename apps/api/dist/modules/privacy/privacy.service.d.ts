import { PrismaService } from '../../infrastructure/database/prisma.service';
import { VaultService } from '../../infrastructure/encryption/vault.service';
import { ObjectStorage } from '../../infrastructure/storage/object-storage.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { TwoPersonService } from '../authorization/two-person.service';
import { DocumentService } from '../documents/document.service';
import { NotificationService } from '../notifications/notification.service';
import { SessionService } from '../authentication/session.service';
import type { AuthContext, RequestMeta } from '../../common/types';
/**
 * Privacy engineering: consent ledger, data-subject requests with country SLA clocks, retention & erasure (including cryptographic
 * erasure of vault identifiers), legal holds, breach register with regulator deadlines, cross-border transfer register.
 * Erasure never overrides statutory retention duties or legal holds: the outcome is then RESTRICTION of processing, with reasons.
 */
export declare class PrivacyService {
    private readonly prisma;
    private readonly vault;
    private readonly storage;
    private readonly audit;
    private readonly policy;
    private readonly twoPerson;
    private readonly docs;
    private readonly notify;
    private readonly sessions;
    private readonly log;
    constructor(prisma: PrismaService, vault: VaultService, storage: ObjectStorage, audit: AuditService, policy: PolicyService, twoPerson: TwoPersonService, docs: DocumentService, notify: NotificationService, sessions: SessionService);
    setConsent(customerId: string, meta: RequestMeta, d: {
        purpose: string;
        granted: boolean;
        noticeVersionId?: string;
    }): Promise<{
        id: string;
        ip: string | null;
        grantedAt: Date;
        customerId: string;
        channel: string;
        purpose: string;
        evidence: import("@prisma/client/runtime/library").JsonValue | null;
        granted: boolean;
        noticeVersionId: string | null;
        withdrawnAt: Date | null;
    }>;
    myConsents(customerId: string): Promise<{
        current: {
            id: string;
            purpose: string;
            granted: boolean;
            at: Date;
        }[];
        history: {
            id: string;
            ip: string | null;
            grantedAt: Date;
            customerId: string;
            channel: string;
            purpose: string;
            evidence: import("@prisma/client/runtime/library").JsonValue | null;
            granted: boolean;
            noticeVersionId: string | null;
            withdrawnAt: Date | null;
        }[];
    }>;
    latestNotice(country: string, language: string): import(".prisma/client").Prisma.Prisma__PrivacyNoticeClient<{
        status: import(".prisma/client").$Enums.TemplateStatus;
        id: string;
        createdAt: Date;
        country: string;
        approvedBy: string | null;
        language: string;
        version: number;
        title: string;
        content: string;
        effectiveFrom: Date | null;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    submitDsr(customerId: string, d: {
        type: string;
        details?: string;
        fields?: string[];
    }): Promise<{
        fields: string[];
        type: string;
        status: import(".prisma/client").$Enums.DsrStatus;
        id: string;
        createdAt: Date;
        customerId: string;
        details: string | null;
        outcome: string | null;
        reference: string;
        dueAt: Date;
        rejectionReason: string | null;
        handledBy: string | null;
        extended: boolean;
        exportDocumentId: string | null;
        completedAt: Date | null;
    }>;
    myDsrs(customerId: string): import(".prisma/client").Prisma.PrismaPromise<{
        fields: string[];
        type: string;
        status: import(".prisma/client").$Enums.DsrStatus;
        id: string;
        createdAt: Date;
        customerId: string;
        details: string | null;
        outcome: string | null;
        reference: string;
        dueAt: Date;
        rejectionReason: string | null;
        handledBy: string | null;
        extended: boolean;
        exportDocumentId: string | null;
        completedAt: Date | null;
    }[]>;
    dsrQueue(overdueOnly?: boolean): import(".prisma/client").Prisma.PrismaPromise<{
        fields: string[];
        type: string;
        status: import(".prisma/client").$Enums.DsrStatus;
        id: string;
        createdAt: Date;
        customerId: string;
        details: string | null;
        outcome: string | null;
        reference: string;
        dueAt: Date;
        rejectionReason: string | null;
        handledBy: string | null;
        extended: boolean;
        exportDocumentId: string | null;
        completedAt: Date | null;
    }[]>;
    /** Assemble everything we hold about the person (access / portability). Sensitive identifiers appear only as masks. */
    buildExport(customerId: string): Promise<any>;
    handleDsr(auth: AuthContext, meta: RequestMeta, id: string, d: {
        action: 'START_IDENTITY_CHECK' | 'FULFIL' | 'REJECT' | 'EXTEND';
        note?: string;
    }): Promise<void>;
    erasureBlockers(customerId: string): Promise<string[]>;
    /** Erase or restrict. Identifier tokens are crypto-shredded (DEK destroyed), documents deleted, profile anonymised. */
    erase(auth: AuthContext | null, customerId: string, meta?: RequestMeta): Promise<{
        erased: boolean;
        blockers: string[];
    }>;
    /** Scheduled retention: finds customers whose every record category has passed its approved retention period. */
    runRetention(): Promise<{
        erased: number;
        restricted: number;
    }>;
    placeHold(auth: AuthContext, meta: RequestMeta, d: {
        customerId?: string;
        loanId?: string;
        reason: string;
    }): Promise<{
        id: string;
        customerId: string | null;
        reason: string;
        loanId: string | null;
        releasedAt: Date | null;
        placedBy: string;
        placedAt: Date;
        releasedBy: string | null;
    }>;
    releaseHold(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
    } | {
        pendingApproval: boolean;
        approvalRequestId?: undefined;
    }>;
    holds(): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        customerId: string | null;
        reason: string;
        loanId: string | null;
        releasedAt: Date | null;
        placedBy: string;
        placedAt: Date;
        releasedBy: string | null;
    }[]>;
    reportBreach(auth: AuthContext, meta: RequestMeta, d: {
        discoveredAt: string;
        description: string;
        severity: number;
        categories: string[];
        recordsAffected?: number;
        countriesAffected: string[];
    }): Promise<{
        status: import(".prisma/client").$Enums.BreachStatus;
        id: string;
        createdAt: Date;
        description: string;
        reference: string;
        closedAt: Date | null;
        categories: string[];
        rootCause: string | null;
        discoveredAt: Date;
        severity: number;
        recordsAffected: number | null;
        countriesAffected: string[];
        regulatorDeadlines: import("@prisma/client/runtime/library").JsonValue | null;
        regulatorNotifiedAt: Date | null;
        individualsNotifiedAt: Date | null;
        remediation: string | null;
        ownerId: string | null;
    }>;
    breaches(): import(".prisma/client").Prisma.PrismaPromise<{
        status: import(".prisma/client").$Enums.BreachStatus;
        id: string;
        createdAt: Date;
        description: string;
        reference: string;
        closedAt: Date | null;
        categories: string[];
        rootCause: string | null;
        discoveredAt: Date;
        severity: number;
        recordsAffected: number | null;
        countriesAffected: string[];
        regulatorDeadlines: import("@prisma/client/runtime/library").JsonValue | null;
        regulatorNotifiedAt: Date | null;
        individualsNotifiedAt: Date | null;
        remediation: string | null;
        ownerId: string | null;
    }[]>;
    updateBreach(auth: AuthContext, id: string, d: any): Promise<{
        status: import(".prisma/client").$Enums.BreachStatus;
        id: string;
        createdAt: Date;
        description: string;
        reference: string;
        closedAt: Date | null;
        categories: string[];
        rootCause: string | null;
        discoveredAt: Date;
        severity: number;
        recordsAffected: number | null;
        countriesAffected: string[];
        regulatorDeadlines: import("@prisma/client/runtime/library").JsonValue | null;
        regulatorNotifiedAt: Date | null;
        individualsNotifiedAt: Date | null;
        remediation: string | null;
        ownerId: string | null;
    }>;
    transfers(): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        approvedBy: string | null;
        purpose: string;
        dataCategory: string;
        fromCountry: string;
        toCountry: string;
        recipient: string;
        mechanism: string;
        vendorId: string | null;
        recordedAt: Date;
    }[]>;
    addTransfer(auth: AuthContext, d: any): import(".prisma/client").Prisma.Prisma__CrossBorderTransferClient<{
        id: string;
        approvedBy: string | null;
        purpose: string;
        dataCategory: string;
        fromCountry: string;
        toCountry: string;
        recipient: string;
        mechanism: string;
        vendorId: string | null;
        recordedAt: Date;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    retentionPolicies(): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        active: boolean;
        country: string;
        approvedBy: string | null;
        action: string;
        dataCategory: string;
        retentionMonths: number;
        trigger: string;
        legalBasis: string | null;
    }[]>;
    upsertRetention(auth: AuthContext, d: {
        country: string;
        dataCategory: string;
        retentionMonths: number;
        trigger: string;
        action: string;
        legalBasis?: string;
    }): Promise<{
        id: string;
        active: boolean;
        country: string;
        approvedBy: string | null;
        action: string;
        dataCategory: string;
        retentionMonths: number;
        trigger: string;
        legalBasis: string | null;
    }>;
}
