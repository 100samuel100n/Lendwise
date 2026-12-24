import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../audit/outbox.service';
import { ComplianceService } from '../regulatory-config/compliance.service';
import { ProductsService } from '../products/products.service';
import { CustomersService } from '../customers/customers.service';
import { AgreementsService } from '../agreements/agreements.service';
import { NotificationService } from '../notifications/notification.service';
import { QueueService } from '../../infrastructure/queue/queue.service';
import { FraudService } from '../risk-management/fraud.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class ApplicationsService {
    private readonly prisma;
    private readonly audit;
    private readonly outbox;
    private readonly compliance;
    private readonly products;
    private readonly customers;
    private readonly agreements;
    private readonly notify;
    private readonly queue;
    private readonly fraud;
    constructor(prisma: PrismaService, audit: AuditService, outbox: OutboxService, compliance: ComplianceService, products: ProductsService, customers: CustomersService, agreements: AgreementsService, notify: NotificationService, queue: QueueService, fraud: FraudService);
    private own;
    create(auth: AuthContext, meta: RequestMeta, d: any): Promise<{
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
    list(auth: AuthContext): Promise<{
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
    /** Customers never see internal risk/compliance state. Neutral wording avoids tipping-off. */
    customerStatus(s: string): string;
    view(auth: AuthContext, id: string): Promise<{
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
    requirements(auth: AuthContext, id: string): Promise<{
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
    }>;
    saveStep(auth: AuthContext, meta: RequestMeta, id: string, stepKey: string, body: unknown): Promise<{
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
    /** Step 7: documents are uploaded via /me/documents; this marks the step complete only when all mandatory documents exist and are clean. */
    completeDocuments(auth: AuthContext, id: string): Promise<{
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
    presentDisclosure(auth: AuthContext, id: string, type: 'PRE_CONTRACTUAL_DISCLOSURE' | 'CONSENT_RECORD' | 'PRIVACY_NOTICE'): Promise<{
        id: string;
        type: "PRE_CONTRACTUAL_DISCLOSURE" | "CONSENT_RECORD" | "PRIVACY_NOTICE";
        markdown: string;
    }>;
    submit(auth: AuthContext, meta: RequestMeta, id: string, signatureId: string): Promise<{
        reference: string;
        status: string;
    }>;
    withdraw(auth: AuthContext, meta: RequestMeta, id: string, reason?: string): Promise<{
        ok: boolean;
    }>;
    respondToInformationRequest(auth: AuthContext, id: string, requestId: string): Promise<{
        status: string;
        id: string;
        createdAt: Date;
        dueDate: Date | null;
        items: import("@prisma/client/runtime/library").JsonValue;
        applicationId: string;
        requestedBy: string;
        respondedAt: Date | null;
    }>;
}
