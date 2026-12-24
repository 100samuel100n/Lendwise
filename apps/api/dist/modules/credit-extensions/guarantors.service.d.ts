import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import { AppConfig } from '../../config/config';
import type { AuthContext, RequestMeta } from '../../common/types';
/** Guarantor lifecycle: INVITED → CONSENTED (guarantor signs in and agrees) → VERIFIED (staff verify identity) → RELEASED (loan closed). */
export declare class GuarantorsService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly notify;
    private readonly cfg;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, notify: NotificationService, cfg: AppConfig);
    private view;
    list(customerId: string, applicationId: string): Promise<{
        id: any;
        applicationId: any;
        fullName: any;
        email: any;
        relationship: any;
        status: any;
        guaranteeLimitMinor: number | null;
        consentedAt: any;
        verifiedAt: any;
        createdAt: any;
    }[]>;
    invite(customerId: string, applicationId: string, d: {
        fullName: string;
        email: string;
        relationship?: string;
        guaranteeLimitMinor?: number;
    }): Promise<{
        id: any;
        applicationId: any;
        fullName: any;
        email: any;
        relationship: any;
        status: any;
        guaranteeLimitMinor: number | null;
        consentedAt: any;
        verifiedAt: any;
        createdAt: any;
    }>;
    remove(customerId: string, id: string): Promise<{
        ok: boolean;
    }>;
    myGuarantees(customerId: string): Promise<{
        application: {
            reference: string;
            amountMinor: number;
            currency: string;
            status: import(".prisma/client").$Enums.ApplicationStatus;
        };
        id: any;
        applicationId: any;
        fullName: any;
        email: any;
        relationship: any;
        status: any;
        guaranteeLimitMinor: number | null;
        consentedAt: any;
        verifiedAt: any;
        createdAt: any;
    }[]>;
    /** What the invitee sees BEFORE agreeing (no applicant personal data beyond what is needed). */
    inviteSummary(auth: AuthContext, token: string): Promise<{
        id: string;
        applicationReference: string;
        amountMinor: number;
        currency: string;
        termPeriods: number;
        guaranteeLimitMinor: number | null;
    }>;
    accept(auth: AuthContext, meta: RequestMeta, token: string): Promise<{
        ok: boolean;
    }>;
    decline(auth: AuthContext, meta: RequestMeta, token: string): Promise<{
        ok: boolean;
    }>;
    private byToken;
    /** The invitation is bound to the invited e-mail address: only the account holding that address can accept. */
    private assertInvitee;
    forApplication(auth: AuthContext, applicationId: string): Promise<{
        id: any;
        applicationId: any;
        fullName: any;
        email: any;
        relationship: any;
        status: any;
        guaranteeLimitMinor: number | null;
        consentedAt: any;
        verifiedAt: any;
        createdAt: any;
    }[]>;
    verify(auth: AuthContext, meta: RequestMeta, id: string, note: string): Promise<{
        ok: boolean;
    }>;
    release(auth: AuthContext, meta: RequestMeta, id: string, reason: string): Promise<{
        ok: boolean;
    }>;
}
