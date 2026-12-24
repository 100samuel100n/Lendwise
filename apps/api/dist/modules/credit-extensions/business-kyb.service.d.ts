import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import type { AuthContext, RequestMeta } from '../../common/types';
/**
 * Business verification (KYB) and beneficial-ownership (UBO) review. The service computes an AUTOMATED CHECKLIST so reviewers see
 * exactly what is missing; the verdict itself is always a human decision by someone holding `business:verify`.
 */
export declare class BusinessKybService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly notify;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, notify: NotificationService);
    checklist(b: any): {
        checks: {
            key: string;
            ok: boolean;
            detail: string;
        }[];
        undeclaredOwnershipPct: number;
        canVerify: boolean;
    };
    list(auth: AuthContext, q: {
        status?: string;
        country?: string;
    }): Promise<{
        id: string;
        legalName: string;
        registrationNumber: string;
        country: string;
        kybStatus: import(".prisma/client").$Enums.VerificationStatus;
        members: number;
        applications: number;
        createdAt: Date;
    }[]>;
    detail(auth: AuthContext, id: string): Promise<{
        id: string;
        legalName: string;
        tradingName: string | null;
        registrationNumber: string;
        country: string;
        region: string | null;
        legalForm: string | null;
        incorporationDate: Date | null;
        industry: string | null;
        kybStatus: import(".prisma/client").$Enums.VerificationStatus;
        members: {
            id: string;
            role: import(".prisma/client").$Enums.BusinessRole;
            ownershipPct: number | null;
            isControlPerson: boolean;
            verificationStatus: import(".prisma/client").$Enums.VerificationStatus;
            invitedEmail: string | null;
            linked: boolean;
            name: string | null;
            acceptedAt: Date | null;
        }[];
        review: {
            checks: {
                key: string;
                ok: boolean;
                detail: string;
            }[];
            undeclaredOwnershipPct: number;
            canVerify: boolean;
        };
    }>;
    start(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
        ok: boolean;
    }>;
    decideMember(auth: AuthContext, meta: RequestMeta, memberId: string, d: {
        decision: 'VERIFIED' | 'REJECTED';
        reason: string;
    }): Promise<{
        ok: boolean;
    }>;
    decide(auth: AuthContext, meta: RequestMeta, id: string, d: {
        decision: 'VERIFIED' | 'REJECTED' | 'REQUIRES_MANUAL_REVIEW';
        reason: string;
    }): Promise<{
        ok: boolean;
    }>;
}
