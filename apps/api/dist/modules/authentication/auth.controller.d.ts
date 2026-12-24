import type { Request, Response } from 'express';
import { z } from 'zod';
import type { AuthContext, RequestMeta } from '../../common/types';
import { AuthService } from './auth.service';
import { MfaService } from './mfa.service';
import { SessionService, Audience } from './session.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
declare const EnrolFinish: z.ZodObject<{
    enrollmentToken: z.ZodString;
    deviceId: z.ZodString;
    code: z.ZodString;
}, "strip", z.ZodTypeAny, {
    code: string;
    enrollmentToken: string;
    deviceId: string;
}, {
    code: string;
    enrollmentToken: string;
    deviceId: string;
}>;
/**
 * One controller, two route prefixes. The unified sign-in flow (`POST /auth/sign-in` → `POST /auth/mfa/verify`) works out the
 * audience from the ACCOUNT TYPE, so a single login page serves customers and staff and the response says where to go next.
 * `/admin/auth/*` remains for explicit staff-only flows and is used by the API's own tests/tools.
 */
export declare class AuthController {
    private readonly auth;
    private readonly mfa;
    private readonly sessions;
    private readonly prisma;
    private readonly audit;
    constructor(auth: AuthService, mfa: MfaService, sessions: SessionService, prisma: PrismaService, audit: AuditService);
    /** Public, read-only: lets the public site know whether a session exists and where its owner belongs. No personal data is returned. */
    session(req: Request): Promise<{
        authenticated: boolean;
        audience: Audience;
        redirectTo: string;
    } | {
        authenticated: boolean;
        audience?: undefined;
        redirectTo?: undefined;
    }>;
    register(b: any, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    verifyEmail(b: {
        email: string;
        code: string;
    }): Promise<{
        ok: boolean;
    }>;
    login(b: {
        email: string;
        password: string;
    }, req: Request, res: Response, m: RequestMeta): Promise<{
        status: "MFA_REQUIRED";
        challengeId: string;
        methods: string[];
    } | {
        status: "MFA_ENROLLMENT_REQUIRED";
        enrollmentToken: string;
    } | {
        status: string;
        user: {
            id: string;
            type: string;
        };
    }>;
    /** Unified sign-in: the account's type decides the audience, session cookies and landing area. */
    signIn(b: {
        email: string;
        password: string;
    }, res: Response, m: RequestMeta): Promise<{
        status: string;
        audience: Audience;
        redirectTo: string;
        user: {
            id: string;
            type: string;
        };
    } | {
        audience: Audience;
        status: "MFA_REQUIRED";
        challengeId: string;
        methods: string[];
        redirectTo?: undefined;
        user?: undefined;
    } | {
        audience: Audience;
        status: "MFA_ENROLLMENT_REQUIRED";
        enrollmentToken: string;
        redirectTo?: undefined;
        user?: undefined;
    }>;
    mfaVerify(b: any, res: Response, m: RequestMeta): Promise<{
        status: "MFA_REQUIRED";
        challengeId: string;
        methods: string[];
    } | {
        status: "MFA_ENROLLMENT_REQUIRED";
        enrollmentToken: string;
    } | {
        status: string;
        audience: Audience;
        redirectTo: string;
        user: {
            id: string;
            type: string;
        };
    }>;
    mfaSms(b: {
        challengeId: string;
    }): Promise<{
        ok: boolean;
    }>;
    mfaPasskeyOptions(b: {
        challengeId: string;
    }): Promise<import("@simplewebauthn/types").PublicKeyCredentialRequestOptionsJSON>;
    enrolStart(b: {
        enrollmentToken: string;
    }): Promise<{
        deviceId: string;
        secret: string;
        otpauthUri: string;
    }>;
    enrolFinish(b: z.infer<typeof EnrolFinish>, req: Request, res: Response, m: RequestMeta): Promise<{
        status: string;
        audience: string;
        redirectTo: string;
        user: any;
        backupCodes: any;
    }>;
    forgot(b: {
        email: string;
    }): Promise<{
        ok: boolean;
    }>;
    reset(b: {
        token: string;
        password: string;
    }): Promise<{
        ok: boolean;
    }>;
    logout(a: AuthContext, req: Request, res: Response): Promise<{
        ok: boolean;
    }>;
    me(a: AuthContext): Promise<{
        id: string;
        type: import(".prisma/client").$Enums.UserType;
        email: string;
        emailVerified: boolean;
        phoneVerified: boolean;
        country: string | null;
        language: string;
        mfaEnrolled: boolean;
        roles: ("SUPER_ADMIN" | "LENDING_ADMIN" | "LOAN_OFFICER" | "UNDERWRITER" | "SENIOR_UNDERWRITER" | "COMPLIANCE_OFFICER" | "AML_OFFICER" | "FRAUD_ANALYST" | "IDV_OFFICER" | "RISK_MANAGER" | "FINANCE_OFFICER" | "COLLECTIONS_OFFICER" | "CUSTOMER_SUPPORT" | "AUDITOR" | "LEGAL_OFFICER")[];
        permissions: ("customer:read" | "customer:update" | "identifier:view_masked" | "identifier:reveal" | "application:read" | "application:assign" | "application:note" | "application:request_info" | "application:escalate" | "application:create_on_behalf" | "application:decide_standard" | "application:decide_senior" | "application:conditional_offer" | "application:modify_terms" | "document:read" | "document:download_sensitive" | "document:review" | "verification:read" | "verification:review" | "verification:decide" | "credit:read" | "credit:run" | "affordability:read" | "underwriting:read" | "underwriting:decide" | "underwriting:override" | "risk:read" | "risk:manage_models" | "fraud:read" | "fraud:investigate" | "fraud:decide" | "aml:read" | "aml:review" | "aml:decide" | "aml:escalate" | "compliance:read" | "compliance:case_manage" | "compliance:config_review" | "product:read" | "product:write" | "product:approve" | "country:read" | "country:write" | "country:approve_activation" | "template:read" | "template:write" | "template:approve" | "loan:read" | "loan:modify_terms" | "loan:adjust_balance" | "loan:restructure" | "payment:read" | "payment:post" | "payment:reverse" | "payment:refund" | "disbursement:read" | "disbursement:authorize" | "disbursement:execute" | "disbursement:high_value_authorize" | "treasury:read" | "treasury:manage" | "reconciliation:run" | "ledger:read" | "collections:read" | "collections:work" | "collections:hardship_decide" | "collections:legal_refer" | "legal:read" | "legal:manage" | "support:read" | "support:message" | "complaint:read" | "complaint:manage" | "audit:read" | "audit:verify" | "audit:export" | "privacy:read" | "privacy:manage_dsr" | "privacy:legal_hold" | "privacy:breach_manage" | "report:read" | "report:regulatory" | "report:export_sensitive" | "report:stress_test" | "iam:read" | "iam:manage_users" | "iam:manage_roles" | "iam:review_access" | "iam:break_glass_review" | "iam:offboard" | "collateral:read" | "collateral:write" | "business:read" | "business:verify" | "facility:read" | "facility:manage" | "rates:manage" | "system:config" | "system:vendor" | "system:regulatory_change" | "system:continuity" | "system:models")[];
        staff: {
            countries: string[];
            specialisms: string[];
            fullName: string;
        } | undefined;
        customerId: string | undefined;
        stepUpAt: Date | null;
        breakGlass: boolean;
    }>;
    stepUpOptions(a: AuthContext): Promise<{
        methods: string[];
        passkey: import("@simplewebauthn/types").PublicKeyCredentialRequestOptionsJSON | undefined;
    }>;
    stepUpSms(a: AuthContext): Promise<{
        ok: boolean;
    }>;
    stepUp(b: any, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    devices(a: AuthContext): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        createdAt: Date;
        kind: import(".prisma/client").$Enums.MfaKind;
        label: string;
        lastUsedAt: Date | null;
    }[]>;
    revokeDevice(id: string, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    totpStart(a: AuthContext): Promise<{
        deviceId: string;
        secret: string;
        otpauthUri: string;
    }>;
    totpFinish(b: {
        deviceId: string;
        code: string;
    }, a: AuthContext): Promise<{
        backupCodes: string[];
    }>;
    backup(a: AuthContext): Promise<{
        backupCodes: string[];
    }>;
    passkeyOptions(a: AuthContext): Promise<import("@simplewebauthn/types").PublicKeyCredentialCreationOptionsJSON>;
    passkeyFinish(b: {
        response: any;
        label?: string;
    }, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    changePw(b: {
        currentPassword: string;
        newPassword: string;
    }, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    sessionsList(a: AuthContext): Promise<{
        current: boolean;
        id: string;
        userAgent: string | null;
        ip: string | null;
        geoCountry: string | null;
        createdAt: Date;
        lastSeenAt: Date;
    }[]>;
    revokeSession(id: string, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    revokeOthers(a: AuthContext): Promise<{
        ok: boolean;
    }>;
    history(a: AuthContext): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        userAgent: string | null;
        ip: string | null;
        geoCountry: string | null;
        createdAt: Date;
        result: string;
        riskFlags: string[];
    }[]>;
    phoneStart(b: {
        phone: string;
    }, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    phoneFinish(b: {
        code: string;
    }, a: AuthContext): Promise<{
        ok: boolean;
    }>;
}
export {};
