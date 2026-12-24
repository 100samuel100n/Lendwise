import { UnderwritingService } from './underwriting.service';
import { AffordabilityService } from '../credit-assessment/affordability.service';
import { CreditService } from '../credit-assessment/credit.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class UnderwritingController {
    private readonly svc;
    private readonly afford;
    private readonly credit;
    constructor(svc: UnderwritingService, afford: AffordabilityService, credit: CreditService);
    queue(a: AuthContext, q: any): Promise<{
        applicationId: string;
        reference: string;
        status: import(".prisma/client").$Enums.ApplicationStatus;
        caseStatus: import(".prisma/client").$Enums.UnderwritingStatus;
        country: string;
        product: string;
        category: import(".prisma/client").$Enums.ProductCategory;
        amountMinor: number;
        currency: string;
        applicant: string;
        currentLevel: number;
        requiredRole: any;
        assignedToId: string | null;
        flags: string[];
        submittedAt: Date | null;
    }[]>;
    view(id: string, a: AuthContext, m: RequestMeta): Promise<{
        id: string;
        reference: string;
        status: import(".prisma/client").$Enums.ApplicationStatus;
        country: string;
        region: string | null;
        currency: string;
        amountMinor: number;
        termPeriods: number;
        frequency: string;
        purpose: string | null;
        product: {
            id: string;
            name: string;
            category: import(".prisma/client").$Enums.ProductCategory;
        };
        riskFlags: string[];
        customer: {
            id: string;
            name: string;
            dateOfBirth: Date | null;
            identityStatus: import(".prisma/client").$Enums.VerificationStatus;
            addressStatus: import(".prisma/client").$Enums.VerificationStatus;
            vulnerable: boolean;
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
        };
        answers: {
            [k: string]: import("@prisma/client/runtime/library").JsonValue;
        };
        scores: {
            id: string;
            createdAt: Date;
            score: number;
            customerId: string;
            band: string;
            kind: import(".prisma/client").$Enums.ScoreKind;
            applicationId: string | null;
            modelId: string | null;
            components: import("@prisma/client/runtime/library").JsonValue;
            reasons: import("@prisma/client/runtime/library").JsonValue;
        }[];
        credit: {
            id: string;
            createdAt: Date;
            score: number;
            band: string;
            applicationId: string;
            modelId: string;
            indicativePdPct: import("@prisma/client/runtime/library").Decimal | null;
            contributions: import("@prisma/client/runtime/library").JsonValue;
            adverseReasons: import("@prisma/client/runtime/library").JsonValue;
            facts: import("@prisma/client/runtime/library").JsonValue;
        } | null;
        affordability: {
            id: string;
            createdAt: Date;
            result: import("@prisma/client/runtime/library").JsonValue;
            outcome: string;
            applicationId: string;
            policyVersion: string | null;
            input: import("@prisma/client/runtime/library").JsonValue;
        } | null;
        complianceChecks: {
            status: import(".prisma/client").$Enums.CheckStatus;
            id: string;
            createdAt: Date;
            detail: import("@prisma/client/runtime/library").JsonValue | null;
            applicationId: string;
            checkKey: string;
        }[];
        verification: {
            type: import(".prisma/client").$Enums.VerificationType;
            status: import(".prisma/client").$Enums.VerificationStatus;
            id: string;
            createdAt: Date;
            expiresAt: Date | null;
            country: string;
            updatedAt: Date;
            customerId: string;
            decidedAt: Date | null;
            reference: string;
            reviewerId: string | null;
            applicationId: string | null;
            source: import(".prisma/client").$Enums.VerificationSource;
            identityConfidence: number | null;
            evidence: import("@prisma/client/runtime/library").JsonValue | null;
            evidenceDocumentIds: string[];
            rejectionReason: string | null;
        }[];
        documents: {
            status: import(".prisma/client").$Enums.DocumentStatus;
            id: string;
            createdAt: Date;
            kind: string;
            classification: import(".prisma/client").$Enums.DataClass;
        }[];
        creditReports: {
            id: string;
            bureau: string;
            summary: import("@prisma/client/runtime/library").JsonValue;
            pulledAt: Date;
        }[];
        screening: {
            status: import(".prisma/client").$Enums.ScreeningStatus;
            id: string;
            createdAt: Date;
            reviewedBy: string | null;
            reviewedAt: Date | null;
            applicationId: string | null;
            listType: import(".prisma/client").$Enums.ListType;
            subjectType: string;
            subjectId: string;
            queryName: string;
            matches: import("@prisma/client/runtime/library").JsonValue;
            highestScore: import("@prisma/client/runtime/library").Decimal;
            resolution: string | null;
        }[];
        case: {
            decisions: {
                approvedAmountMinor: number;
                approvedRatePct: number | null;
                decision: import(".prisma/client").$Enums.DecisionKind;
                id: string;
                role: string;
                createdAt: Date;
                applicationId: string;
                caseId: string;
                level: number;
                decidedBy: string | null;
                automated: boolean;
                reasonCodes: string[];
                rationale: string;
                approvedTermPeriods: number | null;
                conditions: import("@prisma/client/runtime/library").JsonValue | null;
                modelVersions: import("@prisma/client/runtime/library").JsonValue | null;
                customerExplanation: import("@prisma/client/runtime/library").JsonValue | null;
            }[];
            status: import(".prisma/client").$Enums.UnderwritingStatus;
            id: string;
            closedAt: Date | null;
            applicationId: string;
            assignedToId: string | null;
            openedAt: Date;
            approvalPath: import("@prisma/client/runtime/library").JsonValue;
            currentLevel: number;
            automatedEligible: boolean;
            routingReason: string | null;
        } | null;
        events: {
            id: string;
            createdAt: Date;
            actorType: string;
            actorId: string | null;
            fromStatus: string | null;
            toStatus: string | null;
            kind: string;
            detail: import("@prisma/client/runtime/library").JsonValue | null;
            applicationId: string;
        }[];
        notes: {
            id: string;
            createdAt: Date;
            body: string;
            applicationId: string;
            authorId: string;
        }[];
        guarantors: {
            status: string;
            id: string;
            createdAt: Date;
            email: string;
            fullName: string;
            customerId: string | null;
            loanId: string | null;
            verifiedAt: Date | null;
            applicationId: string;
            verifiedBy: string | null;
            agreementDocId: string | null;
            releasedAt: Date | null;
            relationship: string | null;
            guaranteeLimitMinor: bigint | null;
            inviteTokenHash: string | null;
            inviteExpiresAt: Date | null;
            consentedAt: Date | null;
        }[];
        assignedToId: string | null;
    }>;
    assign(id: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    note(id: string, b: {
        body: string;
    }, a: AuthContext): Promise<{
        id: string;
        createdAt: Date;
        body: string;
        applicationId: string;
        authorId: string;
    }>;
    info(id: string, b: {
        items: any[];
        dueDays?: number;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    decide(id: string, b: any, a: AuthContext, m: RequestMeta): Promise<{
        applicationId: string;
        status: string;
        offer: string;
    } | {
        applicationId: string;
        status: string;
        offer?: undefined;
    }>;
    reassess(id: string, b: {
        principalMinor?: number;
        annualRatePct?: number;
        termPeriods?: number;
    }): Promise<import("@lending/engine").AffordabilityResult>;
    pull(id: string, a: AuthContext): Promise<import("../../integrations/adapters").CreditSummary>;
}
