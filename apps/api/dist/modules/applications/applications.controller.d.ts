import { PrismaService } from '../../infrastructure/database/prisma.service';
import { ApplicationsService } from './applications.service';
import { OriginationService } from '../loan-origination/origination.service';
import { AgreementsService } from '../agreements/agreements.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class ApplicationsController {
    private readonly svc;
    private readonly orig;
    private readonly agreements;
    private readonly prisma;
    constructor(svc: ApplicationsService, orig: OriginationService, agreements: AgreementsService, prisma: PrismaService);
    list(a: AuthContext): Promise<{
        id: string;
        reference: string;
        status: import(".prisma/client").$Enums.ApplicationStatus;
        customerStatus: string;
        product: string;
        category: import(".prisma/client").$Enums.ProductCategory;
        amountMinor: number;
        currency: string;
        termPeriods: number;
        currentStep: number;
        completedSteps: string[];
        submittedAt: Date | null;
        expiresAt: Date | null;
    }[]>;
    create(b: any, a: AuthContext, m: RequestMeta): Promise<{
        id: string;
        reference: string;
        status: import(".prisma/client").$Enums.ApplicationStatus;
        customerStatus: string;
        country: string;
        region: string | null;
        currency: string;
        productName: string;
        category: import(".prisma/client").$Enums.ProductCategory;
        amountMinor: number;
        termPeriods: number;
        frequency: string;
        currentStep: number;
        completedSteps: string[];
        answers: {
            [k: string]: import("@prisma/client/runtime/library").JsonValue;
        };
        requirements: {
            documents: import("./requirements").Requirement[];
            acceptedIdDocuments: import("@lending/shared").IdDocumentType[];
            identifiers: {
                type: string;
                label: string;
                note: string | undefined;
            }[];
            consents: string[];
            minAge: number;
            regionLabel: string;
            regions: import("@lending/shared").RegionDef[];
            aprName: "APR" | "APRC" | "Comparison rate" | "Effective annual rate";
            automatedDecisioning: any;
            humanReviewRight: boolean;
        };
        documents: {
            status: import(".prisma/client").$Enums.DocumentStatus;
            id: string;
            kind: string;
        }[];
        openInformationRequests: {
            status: string;
            id: string;
            createdAt: Date;
            dueDate: Date | null;
            items: import("@prisma/client/runtime/library").JsonValue;
            applicationId: string;
            requestedBy: string;
            respondedAt: Date | null;
        }[];
        decision: {
            approvedAmountMinor: number;
            approvedRatePct: number | null;
            decision: import(".prisma/client").$Enums.DecisionKind;
            approvedTermPeriods: number | null;
            conditions: import("@prisma/client/runtime/library").JsonValue;
            customerExplanation: import("@prisma/client/runtime/library").JsonValue;
        } | null;
        steps: readonly [{
            readonly n: 1;
            readonly key: "LOAN_SELECTION";
            readonly title: "Loan selection";
            readonly why: "Tell us which loan you want so we can show only the products available in your country and the information that applies to them.";
        }, {
            readonly n: 2;
            readonly key: "PERSONAL_PROFILE";
            readonly title: "Personal profile";
            readonly why: "We need your legal name, date of birth and contact details to identify you and to meet legal obligations.";
        }, {
            readonly n: 3;
            readonly key: "RESIDENCY";
            readonly title: "Residency verification";
            readonly why: "We verify where you live to meet legal requirements and to protect you against identity fraud.";
        }, {
            readonly n: 4;
            readonly key: "IDENTITY";
            readonly title: "Identity verification";
            readonly why: "We verify that you are who you say you are. Sensitive identifiers are only requested here, encrypted, and visible to a very small number of authorised staff.";
        }, {
            readonly n: 5;
            readonly key: "EMPLOYMENT";
            readonly title: "Employment profile";
            readonly why: "Your employment or business situation helps us assess whether the repayments would be sustainable for you.";
        }, {
            readonly n: 6;
            readonly key: "FINANCIAL_PROFILE";
            readonly title: "Financial profile";
            readonly why: "We assess affordability using your income, regular expenses, assets and existing commitments \u2014 income alone never decides.";
        }, {
            readonly n: 7;
            readonly key: "DOCUMENTS";
            readonly title: "Financial documentation";
            readonly why: "We ask only for the documents relevant to your loan, employment type and country.";
        }, {
            readonly n: 8;
            readonly key: "CREDIT_AUTHORIZATION";
            readonly title: "Credit assessment authorisation";
            readonly why: "Before we access any credit information we need your informed permission and must show you the required disclosures.";
        }, {
            readonly n: 9;
            readonly key: "COMPLIANCE_CHECKS";
            readonly title: "Additional compliance checks";
            readonly why: "Financial-crime and sanctions rules require us to ask a few additional questions.";
        }, {
            readonly n: 10;
            readonly key: "REVIEW";
            readonly title: "Review and confirmation";
            readonly why: "Check everything and correct anything that is wrong before you submit.";
        }, {
            readonly n: 11;
            readonly key: "AGREEMENT";
            readonly title: "Electronic agreement";
            readonly why: "Read the pre-contractual information and the terms. You will confirm with an additional security check.";
        }, {
            readonly n: 12;
            readonly key: "SUBMISSION";
            readonly title: "Submission";
            readonly why: "Submit your application and receive a reference number.";
        }];
    }>;
    get(id: string, a: AuthContext): Promise<{
        id: string;
        reference: string;
        status: import(".prisma/client").$Enums.ApplicationStatus;
        customerStatus: string;
        country: string;
        region: string | null;
        currency: string;
        productName: string;
        category: import(".prisma/client").$Enums.ProductCategory;
        amountMinor: number;
        termPeriods: number;
        frequency: string;
        currentStep: number;
        completedSteps: string[];
        answers: {
            [k: string]: import("@prisma/client/runtime/library").JsonValue;
        };
        requirements: {
            documents: import("./requirements").Requirement[];
            acceptedIdDocuments: import("@lending/shared").IdDocumentType[];
            identifiers: {
                type: string;
                label: string;
                note: string | undefined;
            }[];
            consents: string[];
            minAge: number;
            regionLabel: string;
            regions: import("@lending/shared").RegionDef[];
            aprName: "APR" | "APRC" | "Comparison rate" | "Effective annual rate";
            automatedDecisioning: any;
            humanReviewRight: boolean;
        };
        documents: {
            status: import(".prisma/client").$Enums.DocumentStatus;
            id: string;
            kind: string;
        }[];
        openInformationRequests: {
            status: string;
            id: string;
            createdAt: Date;
            dueDate: Date | null;
            items: import("@prisma/client/runtime/library").JsonValue;
            applicationId: string;
            requestedBy: string;
            respondedAt: Date | null;
        }[];
        decision: {
            approvedAmountMinor: number;
            approvedRatePct: number | null;
            decision: import(".prisma/client").$Enums.DecisionKind;
            approvedTermPeriods: number | null;
            conditions: import("@prisma/client/runtime/library").JsonValue;
            customerExplanation: import("@prisma/client/runtime/library").JsonValue;
        } | null;
        steps: readonly [{
            readonly n: 1;
            readonly key: "LOAN_SELECTION";
            readonly title: "Loan selection";
            readonly why: "Tell us which loan you want so we can show only the products available in your country and the information that applies to them.";
        }, {
            readonly n: 2;
            readonly key: "PERSONAL_PROFILE";
            readonly title: "Personal profile";
            readonly why: "We need your legal name, date of birth and contact details to identify you and to meet legal obligations.";
        }, {
            readonly n: 3;
            readonly key: "RESIDENCY";
            readonly title: "Residency verification";
            readonly why: "We verify where you live to meet legal requirements and to protect you against identity fraud.";
        }, {
            readonly n: 4;
            readonly key: "IDENTITY";
            readonly title: "Identity verification";
            readonly why: "We verify that you are who you say you are. Sensitive identifiers are only requested here, encrypted, and visible to a very small number of authorised staff.";
        }, {
            readonly n: 5;
            readonly key: "EMPLOYMENT";
            readonly title: "Employment profile";
            readonly why: "Your employment or business situation helps us assess whether the repayments would be sustainable for you.";
        }, {
            readonly n: 6;
            readonly key: "FINANCIAL_PROFILE";
            readonly title: "Financial profile";
            readonly why: "We assess affordability using your income, regular expenses, assets and existing commitments \u2014 income alone never decides.";
        }, {
            readonly n: 7;
            readonly key: "DOCUMENTS";
            readonly title: "Financial documentation";
            readonly why: "We ask only for the documents relevant to your loan, employment type and country.";
        }, {
            readonly n: 8;
            readonly key: "CREDIT_AUTHORIZATION";
            readonly title: "Credit assessment authorisation";
            readonly why: "Before we access any credit information we need your informed permission and must show you the required disclosures.";
        }, {
            readonly n: 9;
            readonly key: "COMPLIANCE_CHECKS";
            readonly title: "Additional compliance checks";
            readonly why: "Financial-crime and sanctions rules require us to ask a few additional questions.";
        }, {
            readonly n: 10;
            readonly key: "REVIEW";
            readonly title: "Review and confirmation";
            readonly why: "Check everything and correct anything that is wrong before you submit.";
        }, {
            readonly n: 11;
            readonly key: "AGREEMENT";
            readonly title: "Electronic agreement";
            readonly why: "Read the pre-contractual information and the terms. You will confirm with an additional security check.";
        }, {
            readonly n: 12;
            readonly key: "SUBMISSION";
            readonly title: "Submission";
            readonly why: "Submit your application and receive a reference number.";
        }];
    }>;
    step(id: string, step: string, b: any, a: AuthContext, m: RequestMeta): Promise<{
        id: string;
        reference: string;
        status: import(".prisma/client").$Enums.ApplicationStatus;
        customerStatus: string;
        country: string;
        region: string | null;
        currency: string;
        productName: string;
        category: import(".prisma/client").$Enums.ProductCategory;
        amountMinor: number;
        termPeriods: number;
        frequency: string;
        currentStep: number;
        completedSteps: string[];
        answers: {
            [k: string]: import("@prisma/client/runtime/library").JsonValue;
        };
        requirements: {
            documents: import("./requirements").Requirement[];
            acceptedIdDocuments: import("@lending/shared").IdDocumentType[];
            identifiers: {
                type: string;
                label: string;
                note: string | undefined;
            }[];
            consents: string[];
            minAge: number;
            regionLabel: string;
            regions: import("@lending/shared").RegionDef[];
            aprName: "APR" | "APRC" | "Comparison rate" | "Effective annual rate";
            automatedDecisioning: any;
            humanReviewRight: boolean;
        };
        documents: {
            status: import(".prisma/client").$Enums.DocumentStatus;
            id: string;
            kind: string;
        }[];
        openInformationRequests: {
            status: string;
            id: string;
            createdAt: Date;
            dueDate: Date | null;
            items: import("@prisma/client/runtime/library").JsonValue;
            applicationId: string;
            requestedBy: string;
            respondedAt: Date | null;
        }[];
        decision: {
            approvedAmountMinor: number;
            approvedRatePct: number | null;
            decision: import(".prisma/client").$Enums.DecisionKind;
            approvedTermPeriods: number | null;
            conditions: import("@prisma/client/runtime/library").JsonValue;
            customerExplanation: import("@prisma/client/runtime/library").JsonValue;
        } | null;
        steps: readonly [{
            readonly n: 1;
            readonly key: "LOAN_SELECTION";
            readonly title: "Loan selection";
            readonly why: "Tell us which loan you want so we can show only the products available in your country and the information that applies to them.";
        }, {
            readonly n: 2;
            readonly key: "PERSONAL_PROFILE";
            readonly title: "Personal profile";
            readonly why: "We need your legal name, date of birth and contact details to identify you and to meet legal obligations.";
        }, {
            readonly n: 3;
            readonly key: "RESIDENCY";
            readonly title: "Residency verification";
            readonly why: "We verify where you live to meet legal requirements and to protect you against identity fraud.";
        }, {
            readonly n: 4;
            readonly key: "IDENTITY";
            readonly title: "Identity verification";
            readonly why: "We verify that you are who you say you are. Sensitive identifiers are only requested here, encrypted, and visible to a very small number of authorised staff.";
        }, {
            readonly n: 5;
            readonly key: "EMPLOYMENT";
            readonly title: "Employment profile";
            readonly why: "Your employment or business situation helps us assess whether the repayments would be sustainable for you.";
        }, {
            readonly n: 6;
            readonly key: "FINANCIAL_PROFILE";
            readonly title: "Financial profile";
            readonly why: "We assess affordability using your income, regular expenses, assets and existing commitments \u2014 income alone never decides.";
        }, {
            readonly n: 7;
            readonly key: "DOCUMENTS";
            readonly title: "Financial documentation";
            readonly why: "We ask only for the documents relevant to your loan, employment type and country.";
        }, {
            readonly n: 8;
            readonly key: "CREDIT_AUTHORIZATION";
            readonly title: "Credit assessment authorisation";
            readonly why: "Before we access any credit information we need your informed permission and must show you the required disclosures.";
        }, {
            readonly n: 9;
            readonly key: "COMPLIANCE_CHECKS";
            readonly title: "Additional compliance checks";
            readonly why: "Financial-crime and sanctions rules require us to ask a few additional questions.";
        }, {
            readonly n: 10;
            readonly key: "REVIEW";
            readonly title: "Review and confirmation";
            readonly why: "Check everything and correct anything that is wrong before you submit.";
        }, {
            readonly n: 11;
            readonly key: "AGREEMENT";
            readonly title: "Electronic agreement";
            readonly why: "Read the pre-contractual information and the terms. You will confirm with an additional security check.";
        }, {
            readonly n: 12;
            readonly key: "SUBMISSION";
            readonly title: "Submission";
            readonly why: "Submit your application and receive a reference number.";
        }];
    }>;
    docsDone(id: string, a: AuthContext): Promise<{
        id: string;
        reference: string;
        status: import(".prisma/client").$Enums.ApplicationStatus;
        customerStatus: string;
        country: string;
        region: string | null;
        currency: string;
        productName: string;
        category: import(".prisma/client").$Enums.ProductCategory;
        amountMinor: number;
        termPeriods: number;
        frequency: string;
        currentStep: number;
        completedSteps: string[];
        answers: {
            [k: string]: import("@prisma/client/runtime/library").JsonValue;
        };
        requirements: {
            documents: import("./requirements").Requirement[];
            acceptedIdDocuments: import("@lending/shared").IdDocumentType[];
            identifiers: {
                type: string;
                label: string;
                note: string | undefined;
            }[];
            consents: string[];
            minAge: number;
            regionLabel: string;
            regions: import("@lending/shared").RegionDef[];
            aprName: "APR" | "APRC" | "Comparison rate" | "Effective annual rate";
            automatedDecisioning: any;
            humanReviewRight: boolean;
        };
        documents: {
            status: import(".prisma/client").$Enums.DocumentStatus;
            id: string;
            kind: string;
        }[];
        openInformationRequests: {
            status: string;
            id: string;
            createdAt: Date;
            dueDate: Date | null;
            items: import("@prisma/client/runtime/library").JsonValue;
            applicationId: string;
            requestedBy: string;
            respondedAt: Date | null;
        }[];
        decision: {
            approvedAmountMinor: number;
            approvedRatePct: number | null;
            decision: import(".prisma/client").$Enums.DecisionKind;
            approvedTermPeriods: number | null;
            conditions: import("@prisma/client/runtime/library").JsonValue;
            customerExplanation: import("@prisma/client/runtime/library").JsonValue;
        } | null;
        steps: readonly [{
            readonly n: 1;
            readonly key: "LOAN_SELECTION";
            readonly title: "Loan selection";
            readonly why: "Tell us which loan you want so we can show only the products available in your country and the information that applies to them.";
        }, {
            readonly n: 2;
            readonly key: "PERSONAL_PROFILE";
            readonly title: "Personal profile";
            readonly why: "We need your legal name, date of birth and contact details to identify you and to meet legal obligations.";
        }, {
            readonly n: 3;
            readonly key: "RESIDENCY";
            readonly title: "Residency verification";
            readonly why: "We verify where you live to meet legal requirements and to protect you against identity fraud.";
        }, {
            readonly n: 4;
            readonly key: "IDENTITY";
            readonly title: "Identity verification";
            readonly why: "We verify that you are who you say you are. Sensitive identifiers are only requested here, encrypted, and visible to a very small number of authorised staff.";
        }, {
            readonly n: 5;
            readonly key: "EMPLOYMENT";
            readonly title: "Employment profile";
            readonly why: "Your employment or business situation helps us assess whether the repayments would be sustainable for you.";
        }, {
            readonly n: 6;
            readonly key: "FINANCIAL_PROFILE";
            readonly title: "Financial profile";
            readonly why: "We assess affordability using your income, regular expenses, assets and existing commitments \u2014 income alone never decides.";
        }, {
            readonly n: 7;
            readonly key: "DOCUMENTS";
            readonly title: "Financial documentation";
            readonly why: "We ask only for the documents relevant to your loan, employment type and country.";
        }, {
            readonly n: 8;
            readonly key: "CREDIT_AUTHORIZATION";
            readonly title: "Credit assessment authorisation";
            readonly why: "Before we access any credit information we need your informed permission and must show you the required disclosures.";
        }, {
            readonly n: 9;
            readonly key: "COMPLIANCE_CHECKS";
            readonly title: "Additional compliance checks";
            readonly why: "Financial-crime and sanctions rules require us to ask a few additional questions.";
        }, {
            readonly n: 10;
            readonly key: "REVIEW";
            readonly title: "Review and confirmation";
            readonly why: "Check everything and correct anything that is wrong before you submit.";
        }, {
            readonly n: 11;
            readonly key: "AGREEMENT";
            readonly title: "Electronic agreement";
            readonly why: "Read the pre-contractual information and the terms. You will confirm with an additional security check.";
        }, {
            readonly n: 12;
            readonly key: "SUBMISSION";
            readonly title: "Submission";
            readonly why: "Submit your application and receive a reference number.";
        }];
    }>;
    disclose(id: string, type: string, a: AuthContext): Promise<{
        id: string;
        type: "PRE_CONTRACTUAL_DISCLOSURE" | "CONSENT_RECORD" | "PRIVACY_NOTICE";
        markdown: string;
    }>;
    submit(id: string, b: {
        agreementSignatureId: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        reference: string;
        status: string;
    }>;
    withdraw(id: string, b: {
        reason?: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    respond(id: string, rid: string, a: AuthContext): Promise<{
        status: string;
        id: string;
        createdAt: Date;
        dueDate: Date | null;
        items: import("@prisma/client/runtime/library").JsonValue;
        applicationId: string;
        requestedBy: string;
        respondedAt: Date | null;
    }>;
    offer(id: string, a: AuthContext): Promise<{
        status: import(".prisma/client").$Enums.ApplicationStatus | undefined;
        expiresAt: Date | null | undefined;
        documents: {
            type: string;
            status: string;
            id: string;
            acknowledgedAt: Date | null;
            signatures: {
                id: string;
                signedAt: Date;
            }[];
        }[];
    }>;
    accept(id: string, b: {
        signatureId: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ready: boolean;
        blockers: string[];
        status: string;
    }>;
    decline(id: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    adminList(a: AuthContext, q: any): Promise<{
        total: number;
        rows: {
            id: string;
            reference: string;
            status: import(".prisma/client").$Enums.ApplicationStatus;
            country: string;
            product: string;
            category: import(".prisma/client").$Enums.ProductCategory;
            amountMinor: number;
            currency: string;
            applicant: string;
            assignedToId: string | null;
            submittedAt: Date | null;
            flags: string[];
        }[];
    }>;
    satisfy(id: string, code: string, a: AuthContext, m: RequestMeta): Promise<{
        ready: boolean;
        blockers: string[];
        status: string;
    }>;
}
