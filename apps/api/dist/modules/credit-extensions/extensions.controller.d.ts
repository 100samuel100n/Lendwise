import type { Response } from 'express';
import { z } from 'zod';
import type { AuthContext, RequestMeta } from '../../common/types';
import { CollateralService } from './collateral.service';
import { GuarantorsService } from './guarantors.service';
import { BusinessKybService } from './business-kyb.service';
import { FacilitiesService } from './facilities.service';
import { RatesService } from './rates.service';
import { StatementsService } from './statements.service';
import { NotificationTemplatesService } from './notification-templates.service';
import { PaymentsService } from '../repayment/payments.service';
import { LoansService } from '../loan-servicing/loans.service';
declare const Declare: z.ZodObject<{
    type: z.ZodString;
    description: z.ZodString;
    details: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    insuranceExpiry: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: string;
    description: string;
    details?: Record<string, unknown> | undefined;
    insuranceExpiry?: string | undefined;
}, {
    type: string;
    description: string;
    details?: Record<string, unknown> | undefined;
    insuranceExpiry?: string | undefined;
}>;
declare const Register: z.ZodObject<{
    type: z.ZodString;
    description: z.ZodString;
    details: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    insuranceExpiry: z.ZodOptional<z.ZodString>;
} & {
    country: z.ZodString;
    ownerCustomerId: z.ZodOptional<z.ZodString>;
    ownerBusinessId: z.ZodOptional<z.ZodString>;
    registryRef: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: string;
    country: string;
    description: string;
    details?: Record<string, unknown> | undefined;
    ownerCustomerId?: string | undefined;
    registryRef?: string | undefined;
    ownerBusinessId?: string | undefined;
    insuranceExpiry?: string | undefined;
}, {
    type: string;
    country: string;
    description: string;
    details?: Record<string, unknown> | undefined;
    ownerCustomerId?: string | undefined;
    registryRef?: string | undefined;
    ownerBusinessId?: string | undefined;
    insuranceExpiry?: string | undefined;
}>;
declare const Valuation: z.ZodObject<{
    valueMinor: z.ZodNumber;
    currency: z.ZodString;
    method: z.ZodString;
    valuer: z.ZodString;
    valuationDate: z.ZodString;
    nextDue: z.ZodOptional<z.ZodString>;
    documentId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    currency: string;
    method: string;
    valueMinor: number;
    valuationDate: string;
    valuer: string;
    documentId?: string | undefined;
    nextDue?: string | undefined;
}, {
    currency: string;
    method: string;
    valueMinor: number;
    valuationDate: string;
    valuer: string;
    documentId?: string | undefined;
    nextDue?: string | undefined;
}>;
declare const Lien: z.ZodObject<{
    loanId: z.ZodOptional<z.ZodString>;
    applicationId: z.ZodOptional<z.ZodString>;
    rank: z.ZodOptional<z.ZodNumber>;
    maxAdvanceMinor: z.ZodOptional<z.ZodNumber>;
    registryRef: z.ZodOptional<z.ZodString>;
    registeredAt: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    loanId?: string | undefined;
    applicationId?: string | undefined;
    rank?: number | undefined;
    maxAdvanceMinor?: number | undefined;
    registeredAt?: string | undefined;
    registryRef?: string | undefined;
}, {
    loanId?: string | undefined;
    applicationId?: string | undefined;
    rank?: number | undefined;
    maxAdvanceMinor?: number | undefined;
    registeredAt?: string | undefined;
    registryRef?: string | undefined;
}>;
declare const Invite: z.ZodObject<{
    fullName: z.ZodString;
    email: z.ZodString;
    relationship: z.ZodOptional<z.ZodString>;
    guaranteeLimitMinor: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    email: string;
    fullName: string;
    relationship?: string | undefined;
    guaranteeLimitMinor?: number | undefined;
}, {
    email: string;
    fullName: string;
    relationship?: string | undefined;
    guaranteeLimitMinor?: number | undefined;
}>;
declare const Draw: z.ZodObject<{
    amountMinor: z.ZodNumber;
    termPeriods: z.ZodNumber;
    purpose: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    amountMinor: number;
    termPeriods: number;
    purpose?: string | undefined;
}, {
    amountMinor: number;
    termPeriods: number;
    purpose?: string | undefined;
}>;
declare const NewFacility: z.ZodObject<{
    customerId: z.ZodString;
    businessId: z.ZodOptional<z.ZodString>;
    productId: z.ZodString;
    currency: z.ZodString;
    limitMinor: z.ZodNumber;
    expiryDate: z.ZodOptional<z.ZodString>;
    revolving: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    currency: string;
    customerId: string;
    productId: string;
    limitMinor: number;
    businessId?: string | undefined;
    expiryDate?: string | undefined;
    revolving?: boolean | undefined;
}, {
    currency: string;
    customerId: string;
    productId: string;
    limitMinor: number;
    businessId?: string | undefined;
    expiryDate?: string | undefined;
    revolving?: boolean | undefined;
}>;
declare const Rate: z.ZodObject<{
    name: z.ZodString;
    effectiveDate: z.ZodString;
    ratePct: z.ZodNumber;
    source: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    ratePct: number;
    effectiveDate: string;
    source?: string | undefined;
}, {
    name: string;
    ratePct: number;
    effectiveDate: string;
    source?: string | undefined;
}>;
declare const Tpl: z.ZodObject<{
    event: z.ZodString;
    channel: z.ZodEnum<["EMAIL", "SMS", "IN_APP"]>;
    country: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    language: z.ZodDefault<z.ZodString>;
    subject: z.ZodOptional<z.ZodString>;
    body: z.ZodString;
}, "strip", z.ZodTypeAny, {
    event: string;
    channel: "EMAIL" | "SMS" | "IN_APP";
    language: string;
    body: string;
    country?: string | null | undefined;
    subject?: string | undefined;
}, {
    event: string;
    channel: "EMAIL" | "SMS" | "IN_APP";
    body: string;
    country?: string | null | undefined;
    language?: string | undefined;
    subject?: string | undefined;
}>;
export declare class ExtensionsController {
    private readonly collateral;
    private readonly guarantors;
    private readonly kyb;
    private readonly facilities;
    private readonly rates;
    private readonly statements;
    private readonly templates;
    private readonly payments;
    private readonly loans;
    constructor(collateral: CollateralService, guarantors: GuarantorsService, kyb: BusinessKybService, facilities: FacilitiesService, rates: RatesService, statements: StatementsService, templates: NotificationTemplatesService, payments: PaymentsService, loans: LoansService);
    /** Refinancing quote: what settling this loan would cost today and what is left of a new loan after it. Start the refinance by creating an application with `refinancesLoanId`. */
    refiQuote(id: string, n: string, a: AuthContext): Promise<{
        settlementMinor: number;
        newAmountMinor: number;
        netProceedsMinor: number;
        sufficient: boolean;
        asOf: string;
    }>;
    myCollateral(a: AuthContext): Promise<{
        id: any;
        type: any;
        description: any;
        country: any;
        status: any;
        registryRef: any;
        insuranceExpiry: any;
        createdAt: any;
        latestValuation: {
            valueMinor: number;
            currency: any;
            method: any;
            valuer: any;
            valuationDate: any;
            nextDue: any;
        } | null;
        liens: any;
    }[]>;
    declare(b: z.infer<typeof Declare>, a: AuthContext): Promise<{
        id: any;
        type: any;
        description: any;
        country: any;
        status: any;
        registryRef: any;
        insuranceExpiry: any;
        createdAt: any;
        latestValuation: {
            valueMinor: number;
            currency: any;
            method: any;
            valuer: any;
            valuationDate: any;
            nextDue: any;
        } | null;
        liens: any;
    }>;
    gList(id: string, a: AuthContext): Promise<{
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
    gInvite(id: string, b: z.infer<typeof Invite>, a: AuthContext): Promise<{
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
    gRemove(id: string, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    myGuarantees(a: AuthContext): Promise<{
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
    invite(token: string, a: AuthContext): Promise<{
        id: string;
        applicationReference: string;
        amountMinor: number;
        currency: string;
        termPeriods: number;
        guaranteeLimitMinor: number | null;
    }>;
    accept(b: {
        token: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    decline(b: {
        token: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    myFacilities(a: AuthContext): Promise<{
        limitMinor: number;
        drawnMinor: number;
        reservedMinor: number;
        pendingRequestsMinor: number;
        availableMinor: number;
        expired: boolean;
        id: any;
        reference: any;
        customerId: any;
        businessId: any;
        productId: any;
        currency: any;
        status: any;
        revolving: any;
        expiryDate: any;
    }[]>;
    myDraws(id: string, a: AuthContext): Promise<{
        id: string;
        amountMinor: number;
        termPeriods: number;
        status: string;
        purpose: string | null;
        decisionNote: string | null;
        createdAt: Date;
    }[]>;
    draw(id: string, b: z.infer<typeof Draw>, a: AuthContext): Promise<{
        id: string;
        status: string;
    }>;
    cancelDraw(id: string, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    stmt(id: string, from: string, to: string, a: AuthContext, res: Response): Promise<void>;
    receipt(id: string, a: AuthContext, res: Response): Promise<void>;
    closure(id: string, a: AuthContext, res: Response): Promise<void>;
    cList(a: AuthContext, q: any): Promise<{
        id: any;
        type: any;
        description: any;
        country: any;
        status: any;
        registryRef: any;
        insuranceExpiry: any;
        createdAt: any;
        latestValuation: {
            valueMinor: number;
            currency: any;
            method: any;
            valuer: any;
            valuationDate: any;
            nextDue: any;
        } | null;
        liens: any;
    }[]>;
    cReg(b: z.infer<typeof Register>, a: AuthContext, m: RequestMeta): Promise<{
        id: any;
        type: any;
        description: any;
        country: any;
        status: any;
        registryRef: any;
        insuranceExpiry: any;
        createdAt: any;
        latestValuation: {
            valueMinor: number;
            currency: any;
            method: any;
            valuer: any;
            valuationDate: any;
            nextDue: any;
        } | null;
        liens: any;
    }>;
    cVal(id: string, b: z.infer<typeof Valuation>, a: AuthContext, m: RequestMeta): Promise<{
        id: string;
    }>;
    cStatus(id: string, b: {
        status: 'ACTIVE' | 'RELEASED' | 'SEIZED';
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    cLien(id: string, b: z.infer<typeof Lien>, a: AuthContext, m: RequestMeta): Promise<{
        id: string;
        ltvPct: number;
    }>;
    cRelease(id: string, b: {
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    sgList(id: string, a: AuthContext): Promise<{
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
    sgVerify(id: string, b: {
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    sgRelease(id: string, b: {
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    bList(a: AuthContext, q: any): Promise<{
        id: string;
        legalName: string;
        registrationNumber: string;
        country: string;
        kybStatus: import(".prisma/client").$Enums.VerificationStatus;
        members: number;
        applications: number;
        createdAt: Date;
    }[]>;
    bDetail(id: string, a: AuthContext): Promise<{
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
    bStart(id: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    bDecide(id: string, b: {
        decision: 'VERIFIED' | 'REJECTED' | 'REQUIRES_MANUAL_REVIEW';
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    bMember(id: string, b: {
        decision: 'VERIFIED' | 'REJECTED';
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    fList(a: AuthContext, q: any): Promise<{
        limitMinor: number;
        drawnMinor: number;
        reservedMinor: number;
        pendingRequestsMinor: number;
        availableMinor: number;
        expired: boolean;
        id: any;
        reference: any;
        customerId: any;
        businessId: any;
        productId: any;
        currency: any;
        status: any;
        revolving: any;
        expiryDate: any;
    }[]>;
    fDetail(id: string, a: AuthContext): Promise<{
        loans: {
            outstandingPrincipalMinor: number;
            status: import(".prisma/client").$Enums.LoanStatus;
            id: string;
            loanNumber: string;
        }[];
        drawdowns: {
            id: string;
            amountMinor: number;
            termPeriods: number;
            status: string;
            purpose: string | null;
            createdAt: Date;
        }[];
        limitMinor: number;
        drawnMinor: number;
        reservedMinor: number;
        pendingRequestsMinor: number;
        availableMinor: number;
        expired: boolean;
        id: any;
        reference: any;
        customerId: any;
        businessId: any;
        productId: any;
        currency: any;
        status: any;
        revolving: any;
        expiryDate: any;
    }>;
    fCreate(b: z.infer<typeof NewFacility>, a: AuthContext, m: RequestMeta): Promise<{
        limitMinor: number;
        drawnMinor: number;
        reservedMinor: number;
        pendingRequestsMinor: number;
        availableMinor: number;
        expired: boolean;
        id: any;
        reference: any;
        customerId: any;
        businessId: any;
        productId: any;
        currency: any;
        status: any;
        revolving: any;
        expiryDate: any;
    }>;
    fStatus(id: string, b: {
        status: 'ACTIVE' | 'FROZEN' | 'CLOSED';
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    fDecide(id: string, b: {
        approve: boolean;
        note?: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    fFund(id: string, b: {
        loanId: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    rList(a: AuthContext, name?: string): Promise<{
        id: string;
        name: string;
        effectiveDate: string;
        ratePct: number;
        source: string | null;
    }[]>;
    rRecord(b: z.infer<typeof Rate>, a: AuthContext, m: RequestMeta): Promise<{
        id: string;
    }>;
    rPending(a: AuthContext): Promise<{
        id: string;
        loanId: string;
        loanNumber: string;
        currentRatePct: number;
        newRatePct: number;
        referenceRatePct: number | null;
        effectiveDate: string;
        due: boolean;
    }[]>;
    rApply(id: string, a: AuthContext, m: RequestMeta): Promise<any>;
    nEvents(a: AuthContext): {
        event: string;
        security: boolean;
        hasSms: boolean;
        subject: string;
    }[];
    nList(a: AuthContext, q: any): import(".prisma/client").Prisma.PrismaPromise<{
        status: import(".prisma/client").$Enums.TemplateStatus;
        id: string;
        createdAt: Date;
        country: string | null;
        approvedBy: string | null;
        event: string;
        channel: import(".prisma/client").$Enums.Channel;
        language: string;
        version: number;
        subject: string | null;
        body: string;
        createdBy: string | null;
        approvedAt: Date | null;
    }[]>;
    nPreview(b: {
        event: string;
        subject?: string;
        body: string;
    }, a: AuthContext): {
        subject: string | null;
        body: string;
    };
    nCreate(b: z.infer<typeof Tpl>, a: AuthContext, m: RequestMeta): Promise<{
        status: import(".prisma/client").$Enums.TemplateStatus;
        id: string;
        createdAt: Date;
        country: string | null;
        approvedBy: string | null;
        event: string;
        channel: import(".prisma/client").$Enums.Channel;
        language: string;
        version: number;
        subject: string | null;
        body: string;
        createdBy: string | null;
        approvedAt: Date | null;
    }>;
    nSubmit(id: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    nApprove(id: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    nRetire(id: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
}
export {};
