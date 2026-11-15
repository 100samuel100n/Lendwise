-- CreateEnum
CREATE TYPE "UserType" AS ENUM ('CUSTOMER', 'STAFF');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING', 'ACTIVE', 'LOCKED', 'DISABLED');

-- CreateEnum
CREATE TYPE "MfaKind" AS ENUM ('TOTP', 'PASSKEY', 'SMS');

-- CreateEnum
CREATE TYPE "DataClass" AS ENUM ('PROTECTED', 'RESTRICTED', 'HIGHEST');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('NOT_STARTED', 'PENDING', 'REQUIRES_MANUAL_REVIEW', 'VERIFIED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "VerificationType" AS ENUM ('IDENTITY', 'ADDRESS', 'EMPLOYMENT', 'INCOME', 'BUSINESS_KYB', 'BANK_ACCOUNT');

-- CreateEnum
CREATE TYPE "VerificationSource" AS ENUM ('SELF_DECLARED', 'DOCUMENT_INSPECTION', 'AUTHORITATIVE_SOURCE', 'MANUAL_REVIEW', 'OPEN_BANKING');

-- CreateEnum
CREATE TYPE "MarketStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'RESTRICTED', 'DISABLED');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'PENDING_COMPLIANCE', 'APPROVED', 'ACTIVE', 'SUSPENDED', 'RETIRED');

-- CreateEnum
CREATE TYPE "ProductCategory" AS ENUM ('PERSONAL', 'BUSINESS', 'MORTGAGE', 'ASSET_BACKED', 'EDUCATION', 'INSTITUTIONAL');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'AWAITING_DOCUMENTS', 'AWAITING_VERIFICATION', 'UNDER_REVIEW', 'REFERRED', 'CONDITIONALLY_APPROVED', 'APPROVED', 'DECLINED', 'WITHDRAWN', 'OFFER_ISSUED', 'OFFER_ACCEPTED', 'CONDITIONS_PENDING', 'READY_FOR_DISBURSEMENT', 'DISBURSED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "LoanStatus" AS ENUM ('PENDING_ACTIVATION', 'CURRENT', 'DUE_SOON', 'PAST_DUE', 'DELINQUENT', 'RESTRUCTURED', 'FORBEARANCE', 'DEFAULT', 'LEGAL_REVIEW', 'CHARGED_OFF', 'RECOVERED', 'CLOSED', 'REFINANCED');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('UPLOADED', 'SCANNING', 'CLEAN', 'REJECTED', 'QUARANTINED', 'DELETED');

-- CreateEnum
CREATE TYPE "ScoreKind" AS ENUM ('IDENTITY_CONFIDENCE', 'FRAUD_RISK', 'CREDIT_RISK');

-- CreateEnum
CREATE TYPE "CheckStatus" AS ENUM ('PASS', 'FAIL', 'REVIEW', 'NOT_APPLICABLE', 'PENDING');

-- CreateEnum
CREATE TYPE "DecisionKind" AS ENUM ('APPROVE', 'DECLINE', 'REFER', 'CONDITIONAL_APPROVE', 'REQUEST_INFO');

-- CreateEnum
CREATE TYPE "UnderwritingStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'ESCALATED', 'DECIDED');

-- CreateEnum
CREATE TYPE "ModelKind" AS ENUM ('CREDIT', 'FRAUD', 'IDENTITY', 'AFFORDABILITY', 'DOCUMENT_CLASSIFIER');

-- CreateEnum
CREATE TYPE "ModelStatus" AS ENUM ('DRAFT', 'IN_VALIDATION', 'APPROVED', 'RETIRED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "ListType" AS ENUM ('SANCTIONS', 'PEP', 'ADVERSE_MEDIA', 'INTERNAL_BLOCK');

-- CreateEnum
CREATE TYPE "ScreeningStatus" AS ENUM ('NO_MATCH', 'ALERT', 'CLEARED', 'CONFIRMED', 'ESCALATED');

-- CreateEnum
CREATE TYPE "CaseType" AS ENUM ('SANCTIONS', 'PEP', 'AML', 'FRAUD', 'KYC_EXCEPTION', 'REGULATORY', 'OTHER');

-- CreateEnum
CREATE TYPE "CaseStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'ESCALATED', 'CLOSED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'REVERSED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PaymentDirection" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "PaymentKind" AS ENUM ('REPAYMENT', 'DISBURSEMENT', 'REFUND', 'RECOVERY');

-- CreateEnum
CREATE TYPE "ReconStatus" AS ENUM ('UNMATCHED', 'MATCHED', 'EXCEPTION');

-- CreateEnum
CREATE TYPE "InstallmentStatus" AS ENUM ('SCHEDULED', 'DUE', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'WAIVED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE');

-- CreateEnum
CREATE TYPE "DisbursementStatus" AS ENUM ('PENDING_CHECKS', 'PENDING_AUTHORIZATION', 'AUTHORIZED', 'SUBMITTED', 'SETTLED', 'FAILED', 'CANCELLED', 'REVERSED');

-- CreateEnum
CREATE TYPE "FundingType" AS ENUM ('COMPANY_CAPITAL', 'INSTITUTIONAL_FACILITY', 'BANK_PARTNERSHIP', 'PRIVATE_CREDIT_FUND', 'INSTITUTIONAL_INVESTOR', 'OTHER');

-- CreateEnum
CREATE TYPE "CollectionStatus" AS ENUM ('OPEN', 'PROMISE_TO_PAY', 'ARRANGEMENT', 'HARDSHIP', 'DISPUTED', 'LEGAL', 'RECOVERY', 'CLOSED');

-- CreateEnum
CREATE TYPE "HardshipStatus" AS ENUM ('SUBMITTED', 'ASSESSING', 'OFFERED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN', 'COMPLETED');

-- CreateEnum
CREATE TYPE "TemplateStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'RETIRED');

-- CreateEnum
CREATE TYPE "Channel" AS ENUM ('EMAIL', 'SMS', 'IN_APP', 'PUSH', 'SECURE_MESSAGE');

-- CreateEnum
CREATE TYPE "CommStatus" AS ENUM ('QUEUED', 'SENT', 'DELIVERED', 'FAILED', 'SUPPRESSED');

-- CreateEnum
CREATE TYPE "TwoPersonStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'CONSUMED');

-- CreateEnum
CREATE TYPE "DsrStatus" AS ENUM ('RECEIVED', 'IDENTITY_CHECK', 'IN_PROGRESS', 'COMPLETED', 'PARTIALLY_COMPLETED', 'REJECTED');

-- CreateEnum
CREATE TYPE "BreachStatus" AS ENUM ('DETECTED', 'CONTAINED', 'ASSESSING', 'NOTIFYING', 'CLOSED');

-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('RECEIVED', 'ACKNOWLEDGED', 'INVESTIGATING', 'RESOLVED', 'ESCALATED', 'CLOSED');

-- CreateEnum
CREATE TYPE "BusinessRole" AS ENUM ('DIRECTOR', 'BENEFICIAL_OWNER', 'AUTHORISED_REPRESENTATIVE', 'COMPANY_SECRETARY', 'ACCOUNTANT');

-- CreateEnum
CREATE TYPE "CollateralStatus" AS ENUM ('PENDING', 'ACTIVE', 'RELEASED', 'SEIZED');

-- CreateEnum
CREATE TYPE "StaffStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'OFFBOARDED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "type" "UserType" NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerifiedAt" TIMESTAMP(3),
    "phone" TEXT,
    "phoneVerifiedAt" TIMESTAMP(3),
    "status" "UserStatus" NOT NULL DEFAULT 'PENDING',
    "country" CHAR(2),
    "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "mfaRequired" BOOLEAN NOT NULL DEFAULT false,
    "mfaEnrolledAt" TIMESTAMP(3),
    "passwordChangedAt" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordCredential" (
    "userId" UUID NOT NULL,
    "hash" TEXT NOT NULL,
    "history" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PasswordCredential_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "MfaDevice" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "MfaKind" NOT NULL,
    "label" TEXT NOT NULL,
    "secretEnc" TEXT,
    "credentialId" TEXT,
    "publicKey" TEXT,
    "counter" BIGINT NOT NULL DEFAULT 0,
    "transports" TEXT[],
    "verifiedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MfaDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BackupCode" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BackupCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationCode" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "audience" "UserType" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "csrfHash" TEXT NOT NULL,
    "deviceHash" TEXT,
    "userAgent" TEXT,
    "ip" TEXT,
    "geoCountry" TEXT,
    "mfaVerifiedAt" TIMESTAMP(3),
    "stepUpAt" TIMESTAMP(3),
    "stepUpMethod" TEXT,
    "breakGlass" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "idleExpiresAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "revokeReason" TEXT,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoginEvent" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "emailHash" TEXT NOT NULL,
    "audience" "UserType" NOT NULL,
    "result" TEXT NOT NULL,
    "ip" TEXT,
    "geoCountry" TEXT,
    "deviceHash" TEXT,
    "userAgent" TEXT,
    "riskFlags" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrustedDevice" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "deviceHash" TEXT NOT NULL,
    "label" TEXT,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "TrustedDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffProfile" (
    "userId" UUID NOT NULL,
    "fullName" TEXT NOT NULL,
    "department" TEXT,
    "managerId" UUID,
    "countries" TEXT[],
    "specialisms" TEXT[],
    "status" "StaffStatus" NOT NULL DEFAULT 'ACTIVE',
    "employmentEndedAt" TIMESTAMP(3),
    "lastAccessReviewAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "StaffRoleAssignment" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "grantedBy" UUID NOT NULL,
    "approvedBy" UUID,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "StaffRoleAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccessReview" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "startedBy" UUID NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccessReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccessReviewItem" (
    "id" UUID NOT NULL,
    "reviewId" UUID NOT NULL,
    "staffUserId" UUID NOT NULL,
    "roles" TEXT[],
    "decision" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewerId" UUID,
    "decidedAt" TIMESTAMP(3),
    "comment" TEXT,

    CONSTRAINT "AccessReviewItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BreakGlassSession" (
    "id" UUID NOT NULL,
    "staffUserId" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "incidentRef" TEXT NOT NULL,
    "scope" JSONB NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "reviewedBy" UUID,
    "reviewedAt" TIMESTAMP(3),
    "reviewOutcome" TEXT,

    CONSTRAINT "BreakGlassSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TwoPersonRequest" (
    "id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "requesterId" UUID NOT NULL,
    "payload" JSONB NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "status" "TwoPersonStatus" NOT NULL DEFAULT 'PENDING',
    "approverId" UUID,
    "decidedAt" TIMESTAMP(3),
    "comment" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TwoPersonRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'INDIVIDUAL',
    "legalFirstName" TEXT,
    "middleName" TEXT,
    "legalLastName" TEXT,
    "previousNames" JSONB,
    "dateOfBirth" DATE,
    "countryOfBirth" CHAR(2),
    "citizenships" TEXT[],
    "countryOfResidence" CHAR(2),
    "gender" TEXT,
    "maritalStatus" TEXT,
    "residentialStatus" TEXT,
    "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
    "taxResidencies" TEXT[],
    "secondaryEmail" TEXT,
    "alternativePhone" TEXT,
    "identityStatus" "VerificationStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "addressStatus" "VerificationStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "vulnerable" BOOLEAN NOT NULL DEFAULT false,
    "deceasedAt" TIMESTAMP(3),
    "restrictedProcessing" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Address" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "line1" TEXT NOT NULL,
    "line2" TEXT,
    "unit" TEXT,
    "city" TEXT NOT NULL,
    "region" TEXT,
    "postalCode" TEXT NOT NULL,
    "country" CHAR(2) NOT NULL,
    "residentSince" DATE,
    "tenure" TEXT,
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Address_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Business" (
    "id" UUID NOT NULL,
    "legalName" TEXT NOT NULL,
    "tradingName" TEXT,
    "registrationNumber" TEXT NOT NULL,
    "country" CHAR(2) NOT NULL,
    "region" TEXT,
    "legalForm" TEXT,
    "incorporationDate" DATE,
    "industry" TEXT,
    "address" JSONB,
    "kybStatus" "VerificationStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Business_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessMember" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "customerId" UUID,
    "invitedEmail" TEXT,
    "role" "BusinessRole" NOT NULL,
    "ownershipPct" DECIMAL(5,2),
    "isControlPerson" BOOLEAN NOT NULL DEFAULT false,
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdentityRecord" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "applicationId" UUID,
    "country" CHAR(2) NOT NULL,
    "documentType" TEXT NOT NULL,
    "documentNumberToken" TEXT,
    "documentNumberMask" TEXT,
    "issuingCountry" CHAR(2),
    "issueDate" DATE,
    "expiryDate" DATE,
    "identifierType" TEXT,
    "identifierToken" TEXT,
    "identifierMask" TEXT,
    "identifierChecksumVerified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IdentityRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BankAccount" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "holderName" TEXT NOT NULL,
    "country" CHAR(2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "accountEnc" TEXT NOT NULL,
    "accountLast4" TEXT NOT NULL,
    "routingEnc" TEXT,
    "bankName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "verifiedVia" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "nameMatchScore" DECIMAL(5,2),
    "cooldownUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationCase" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "customerId" UUID NOT NULL,
    "applicationId" UUID,
    "type" "VerificationType" NOT NULL,
    "country" CHAR(2) NOT NULL,
    "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "source" "VerificationSource" NOT NULL DEFAULT 'DOCUMENT_INSPECTION',
    "identityConfidence" INTEGER,
    "evidence" JSONB,
    "evidenceDocumentIds" TEXT[],
    "reviewerId" UUID,
    "rejectionReason" TEXT,
    "expiresAt" TIMESTAMP(3),
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VerificationCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationEvent" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "actorType" TEXT NOT NULL,
    "actorId" TEXT,
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Document" (
    "id" UUID NOT NULL,
    "ownerCustomerId" UUID,
    "applicationId" UUID,
    "loanId" UUID,
    "kind" TEXT NOT NULL,
    "classification" "DataClass" NOT NULL DEFAULT 'RESTRICTED',
    "status" "DocumentStatus" NOT NULL DEFAULT 'UPLOADED',
    "title" TEXT,
    "currentVersion" INTEGER NOT NULL DEFAULT 1,
    "retentionUntil" TIMESTAMP(3),
    "legalHold" BOOLEAN NOT NULL DEFAULT false,
    "requestedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentVersion" (
    "id" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "iv" TEXT NOT NULL,
    "authTag" TEXT NOT NULL,
    "wrappedDek" TEXT NOT NULL,
    "keyId" TEXT NOT NULL,
    "scanStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "scannedAt" TIMESTAMP(3),
    "sanitised" BOOLEAN NOT NULL DEFAULT false,
    "originalNameHash" TEXT,
    "uploadedBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "supersededAt" TIMESTAMP(3),

    CONSTRAINT "DocumentVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentAccessEvent" (
    "id" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "actorType" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "ip" TEXT,
    "result" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentAccessEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentRequest" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "requestedBy" UUID,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "fulfilledByDocumentId" UUID,
    "dueDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employer" (
    "id" UUID NOT NULL,
    "legalName" TEXT NOT NULL,
    "country" CHAR(2),
    "address" JSONB,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Employer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmploymentRecord" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "applicationId" UUID,
    "status" TEXT NOT NULL,
    "employmentType" TEXT,
    "employerId" UUID,
    "employerName" TEXT,
    "jobTitle" TEXT,
    "occupation" TEXT,
    "industry" TEXT,
    "startDate" DATE,
    "endDate" DATE,
    "contractType" TEXT,
    "currency" CHAR(3),
    "grossAnnualIncomeMinor" BIGINT,
    "netMonthlyIncomeMinor" BIGINT,
    "salaryFrequency" TEXT,
    "additionalIncomeMinor" BIGINT,
    "selfEmployed" JSONB,
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmploymentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncomeRecord" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "applicationId" UUID,
    "source" TEXT NOT NULL,
    "monthlyMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncomeRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpenseRecord" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "applicationId" UUID,
    "category" TEXT NOT NULL,
    "monthlyMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExpenseRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetRecord" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "applicationId" UUID,
    "kind" TEXT NOT NULL,
    "description" TEXT,
    "valueMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssetRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiabilityRecord" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "applicationId" UUID,
    "kind" TEXT NOT NULL,
    "lender" TEXT,
    "outstandingMinor" BIGINT NOT NULL,
    "monthlyPaymentMinor" BIGINT NOT NULL,
    "limitMinor" BIGINT,
    "currency" CHAR(3) NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiabilityRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanProduct" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "productType" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "ProductCategory" NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT',
    "currentVersion" INTEGER NOT NULL DEFAULT 1,
    "activeVersionId" UUID,
    "minAmountMinor" BIGINT NOT NULL,
    "maxAmountMinor" BIGINT NOT NULL,
    "minTermPeriods" INTEGER NOT NULL,
    "maxTermPeriods" INTEGER NOT NULL,
    "secured" BOOLEAN NOT NULL DEFAULT false,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoanProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductVersion" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "config" JSONB NOT NULL,
    "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT',
    "legalReviewRef" TEXT,
    "complianceApprovedBy" UUID,
    "complianceApprovedAt" TIMESTAMP(3),
    "activatedBy" UUID,
    "activatedAt" TIMESTAMP(3),
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductCountry" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "country" CHAR(2) NOT NULL,
    "region" TEXT NOT NULL DEFAULT '*',
    "enabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ProductCountry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingPolicy" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "tiers" JSONB NOT NULL,
    "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT',
    "approvedBy" UUID,
    "approvedAt" TIMESTAMP(3),
    "effectiveFrom" TIMESTAMP(3),
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PricingPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentRequirementRule" (
    "id" UUID NOT NULL,
    "productId" UUID,
    "country" CHAR(2),
    "kind" TEXT NOT NULL,
    "condition" JSONB,
    "reason" TEXT NOT NULL,
    "optional" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "DocumentRequirementRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LegalEntity" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "country" CHAR(2) NOT NULL,
    "registrationNumber" TEXT,
    "reportingCurrency" CHAR(3) NOT NULL,
    "address" JSONB,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LegalEntity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RegulatoryAuthorization" (
    "id" UUID NOT NULL,
    "legalEntityId" UUID NOT NULL,
    "country" CHAR(2) NOT NULL,
    "region" TEXT,
    "authority" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "validFrom" DATE,
    "validTo" DATE,
    "verifiedBy" UUID,
    "verifiedAt" TIMESTAMP(3),
    "displayPublicly" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "RegulatoryAuthorization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComplianceProfile" (
    "id" UUID NOT NULL,
    "country" CHAR(2) NOT NULL,
    "region" TEXT NOT NULL DEFAULT '*',
    "productCategory" "ProductCategory" NOT NULL,
    "legalEntityId" UUID,
    "status" "MarketStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "lendingPermission" JSONB,
    "minCustomerAge" INTEGER,
    "identificationRules" JSONB,
    "creditReportAuthorization" JSONB,
    "dataRetention" JSONB,
    "rateFeeLimits" JSONB,
    "agreementTemplateKey" TEXT,
    "disclosureTemplateKey" TEXT,
    "complaintProcess" JSONB,
    "collectionsRules" JSONB,
    "automatedDecisioning" JSONB,
    "aprConvention" TEXT,
    "aprDisplayDecimals" INTEGER,
    "dayCount" TEXT,
    "dsrResponseDays" INTEGER,
    "cancellationRights" JSONB,
    "allowedDisbursementRails" TEXT[],
    "legalReviewRef" TEXT,
    "reviewedBy" UUID,
    "approvedBy" UUID,
    "approvedAt" TIMESTAMP(3),
    "nextReviewDue" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ComplianceProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RegulatoryChange" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "country" CHAR(2) NOT NULL,
    "source" TEXT,
    "summary" TEXT NOT NULL,
    "categories" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "ownerId" UUID,
    "dueDate" DATE,
    "linkedProfileIds" TEXT[],
    "outcome" TEXT,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RegulatoryChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Application" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "customerId" UUID NOT NULL,
    "businessId" UUID,
    "productId" UUID NOT NULL,
    "productVersionId" UUID NOT NULL,
    "complianceProfileId" UUID,
    "country" CHAR(2) NOT NULL,
    "region" TEXT,
    "currency" CHAR(3) NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'DRAFT',
    "amountMinor" BIGINT NOT NULL,
    "termPeriods" INTEGER NOT NULL,
    "frequency" TEXT NOT NULL,
    "purpose" TEXT,
    "repeatBorrower" BOOLEAN NOT NULL DEFAULT false,
    "refinancesLoanId" UUID,
    "currentStep" INTEGER NOT NULL DEFAULT 1,
    "completedSteps" TEXT[],
    "riskFlags" TEXT[],
    "assignedToId" UUID,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "createdByStaffId" UUID,
    "requestedHumanReview" BOOLEAN NOT NULL DEFAULT false,
    "channel" TEXT NOT NULL DEFAULT 'WEB',
    "deviceHash" TEXT,
    "ip" TEXT,
    "snapshotHash" TEXT,
    "submittedAt" TIMESTAMP(3),
    "decidedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "withdrawnReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationAnswer" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "stepKey" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApplicationAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationEvent" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT,
    "actorType" TEXT NOT NULL,
    "actorId" TEXT,
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationNote" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationSnapshot" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "sha256" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InformationRequest" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "requestedBy" UUID NOT NULL,
    "items" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "dueDate" DATE,
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InformationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Guarantor" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "loanId" UUID,
    "customerId" UUID,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "relationship" TEXT,
    "status" TEXT NOT NULL DEFAULT 'INVITED',
    "guaranteeLimitMinor" BIGINT,
    "agreementDocId" UUID,
    "inviteTokenHash" TEXT,
    "inviteExpiresAt" TIMESTAMP(3),
    "consentedAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "verifiedBy" UUID,
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Guarantor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationFingerprint" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "identifierBlindIdx" TEXT,
    "emailHash" TEXT,
    "phoneHash" TEXT,
    "deviceHash" TEXT,
    "ipHash" TEXT,
    "addressDobHash" TEXT,
    "nameHash" TEXT,
    "docHashes" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationFingerprint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreditReport" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "bureau" TEXT NOT NULL,
    "reportRef" TEXT,
    "consentId" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "summary" JSONB NOT NULL,
    "rawDocumentId" UUID,
    "pulledBy" UUID,
    "pulledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "CreditReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreditAssessment" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "modelId" UUID NOT NULL,
    "score" INTEGER NOT NULL,
    "band" TEXT NOT NULL,
    "indicativePdPct" DECIMAL(6,3),
    "contributions" JSONB NOT NULL,
    "adverseReasons" JSONB NOT NULL,
    "facts" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreditAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AffordabilityAssessment" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "policyVersion" TEXT,
    "input" JSONB NOT NULL,
    "result" JSONB NOT NULL,
    "outcome" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AffordabilityAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScoreResult" (
    "id" UUID NOT NULL,
    "applicationId" UUID,
    "customerId" UUID NOT NULL,
    "kind" "ScoreKind" NOT NULL,
    "modelId" UUID,
    "score" INTEGER NOT NULL,
    "band" TEXT NOT NULL,
    "components" JSONB NOT NULL,
    "reasons" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScoreResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComplianceCheckResult" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "checkKey" TEXT NOT NULL,
    "status" "CheckStatus" NOT NULL,
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ComplianceCheckResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UnderwritingCase" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "status" "UnderwritingStatus" NOT NULL DEFAULT 'OPEN',
    "approvalPath" JSONB NOT NULL,
    "currentLevel" INTEGER NOT NULL DEFAULT 0,
    "assignedToId" UUID,
    "automatedEligible" BOOLEAN NOT NULL DEFAULT false,
    "routingReason" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "UnderwritingCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Decision" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "level" INTEGER NOT NULL,
    "role" TEXT NOT NULL,
    "decision" "DecisionKind" NOT NULL,
    "decidedBy" UUID,
    "automated" BOOLEAN NOT NULL DEFAULT false,
    "reasonCodes" TEXT[],
    "rationale" TEXT NOT NULL,
    "approvedAmountMinor" BIGINT,
    "approvedTermPeriods" INTEGER,
    "approvedRatePct" DECIMAL(9,6),
    "conditions" JSONB,
    "modelVersions" JSONB,
    "customerExplanation" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Decision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalRecord" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "decisionId" UUID NOT NULL,
    "level" INTEGER NOT NULL,
    "role" TEXT NOT NULL,
    "approverId" UUID NOT NULL,
    "outcome" TEXT NOT NULL,
    "authorityLimitMinor" BIGINT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApprovalRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DelegationRule" (
    "id" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "productCategory" TEXT,
    "country" CHAR(2),
    "currency" CHAR(3) NOT NULL,
    "maxAmountMinor" BIGINT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "approvedBy" UUID,
    "policyRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DelegationRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RiskModel" (
    "id" UUID NOT NULL,
    "kind" "ModelKind" NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "status" "ModelStatus" NOT NULL DEFAULT 'DRAFT',
    "config" JSONB NOT NULL,
    "scope" JSONB,
    "owner" TEXT,
    "approvedBy" UUID,
    "approvedAt" TIMESTAMP(3),
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RiskModel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelValidation" (
    "id" UUID NOT NULL,
    "modelId" UUID NOT NULL,
    "validator" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "findings" TEXT NOT NULL,
    "metrics" JSONB,
    "outcome" TEXT NOT NULL,
    "validatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModelValidation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelPerformanceSnapshot" (
    "id" UUID NOT NULL,
    "modelId" UUID NOT NULL,
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "sampleSize" INTEGER NOT NULL,
    "psi" DECIMAL(8,5),
    "gini" DECIMAL(6,4),
    "ks" DECIMAL(6,4),
    "approvalRatePct" DECIMAL(6,2),
    "overrideRatePct" DECIMAL(6,2),
    "alerts" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModelPerformanceSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WatchlistSource" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "listType" "ListType" NOT NULL,
    "authority" TEXT,
    "version" TEXT,
    "entryCount" INTEGER NOT NULL DEFAULT 0,
    "loadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "loadedBy" UUID,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "WatchlistSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WatchlistEntry" (
    "id" UUID NOT NULL,
    "sourceId" UUID NOT NULL,
    "externalRef" TEXT,
    "entityType" TEXT NOT NULL DEFAULT 'PERSON',
    "names" TEXT[],
    "normalizedNames" TEXT[],
    "dateOfBirth" TEXT,
    "countries" TEXT[],
    "programs" TEXT[],
    "remarks" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "WatchlistEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScreeningResult" (
    "id" UUID NOT NULL,
    "subjectType" TEXT NOT NULL,
    "subjectId" UUID NOT NULL,
    "applicationId" UUID,
    "listType" "ListType" NOT NULL,
    "queryName" TEXT NOT NULL,
    "matches" JSONB NOT NULL,
    "highestScore" DECIMAL(5,1) NOT NULL,
    "status" "ScreeningStatus" NOT NULL,
    "reviewedBy" UUID,
    "reviewedAt" TIMESTAMP(3),
    "resolution" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScreeningResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComplianceCase" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "type" "CaseType" NOT NULL,
    "status" "CaseStatus" NOT NULL DEFAULT 'OPEN',
    "priority" INTEGER NOT NULL DEFAULT 2,
    "customerId" UUID,
    "applicationId" UUID,
    "loanId" UUID,
    "assignedToId" UUID,
    "escalatedToId" UUID,
    "summary" TEXT NOT NULL,
    "outcome" TEXT,
    "openedBy" UUID,
    "dueAt" TIMESTAMP(3),
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "ComplianceCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComplianceCaseEvent" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "actorId" UUID,
    "kind" TEXT NOT NULL,
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ComplianceCaseEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FraudAlert" (
    "id" UUID NOT NULL,
    "applicationId" UUID,
    "customerId" UUID NOT NULL,
    "score" INTEGER NOT NULL,
    "band" TEXT NOT NULL,
    "ruleHits" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "assignedToId" UUID,
    "caseId" UUID,
    "outcome" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "FraudAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Facility" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "customerId" UUID NOT NULL,
    "businessId" UUID,
    "productId" UUID NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "limitMinor" BIGINT NOT NULL,
    "drawnMinor" BIGINT NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "expiryDate" DATE,
    "revolving" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Facility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FacilityDrawdown" (
    "id" UUID NOT NULL,
    "facilityId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "termPeriods" INTEGER NOT NULL,
    "purpose" TEXT,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "decidedBy" UUID,
    "decisionNote" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FacilityDrawdown_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferenceRateValue" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "ratePct" DECIMAL(9,6) NOT NULL,
    "source" TEXT,
    "enteredBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferenceRateValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Loan" (
    "id" UUID NOT NULL,
    "loanNumber" TEXT NOT NULL,
    "customerId" UUID NOT NULL,
    "businessId" UUID,
    "applicationId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "productVersionId" UUID NOT NULL,
    "facilityId" UUID,
    "legalEntityId" UUID,
    "fundingSourceId" UUID,
    "country" CHAR(2) NOT NULL,
    "region" TEXT,
    "currency" CHAR(3) NOT NULL,
    "status" "LoanStatus" NOT NULL DEFAULT 'PENDING_ACTIVATION',
    "originalPrincipalMinor" BIGINT NOT NULL,
    "outstandingPrincipalMinor" BIGINT NOT NULL,
    "annualRatePct" DECIMAL(9,6) NOT NULL,
    "rateType" TEXT NOT NULL DEFAULT 'FIXED',
    "aprPct" DECIMAL(9,4) NOT NULL,
    "aprConvention" TEXT NOT NULL,
    "interestMethod" TEXT NOT NULL,
    "dayCount" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "termPeriods" INTEGER NOT NULL,
    "commencementDate" DATE,
    "firstDueDate" DATE,
    "maturityDate" DATE,
    "agreementDocId" UUID,
    "disbursementId" UUID,
    "allocationPolicy" JSONB NOT NULL,
    "delinquencyPolicy" JSONB NOT NULL,
    "earlyRepayment" JSONB,
    "autopay" BOOLEAN NOT NULL DEFAULT false,
    "dpd" INTEGER NOT NULL DEFAULT 0,
    "nextDueDate" DATE,
    "nextDueAmountMinor" BIGINT,
    "interestPaidThrough" DATE,
    "lastAccrualDate" DATE,
    "escalationHold" BOOLEAN NOT NULL DEFAULT false,
    "lastStatusChangeAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "closureReason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Loan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanTerms" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "annualRatePct" DECIMAL(9,6) NOT NULL,
    "remainingPeriods" INTEGER NOT NULL,
    "frequency" TEXT NOT NULL,
    "interestMethod" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "approvedBy" UUID,
    "twoPersonRequestId" UUID,
    "supersededAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoanTerms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RepaymentSchedule" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "totals" JSONB NOT NULL,
    "createdBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RepaymentSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Installment" (
    "id" UUID NOT NULL,
    "scheduleId" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "dueDate" DATE NOT NULL,
    "principalMinor" BIGINT NOT NULL,
    "interestMinor" BIGINT NOT NULL,
    "feeMinor" BIGINT NOT NULL DEFAULT 0,
    "taxMinor" BIGINT NOT NULL DEFAULT 0,
    "penaltyMinor" BIGINT NOT NULL DEFAULT 0,
    "paidPrincipalMinor" BIGINT NOT NULL DEFAULT 0,
    "paidInterestMinor" BIGINT NOT NULL DEFAULT 0,
    "paidFeeMinor" BIGINT NOT NULL DEFAULT 0,
    "paidTaxMinor" BIGINT NOT NULL DEFAULT 0,
    "paidPenaltyMinor" BIGINT NOT NULL DEFAULT 0,
    "accruedInterestMinor" BIGINT NOT NULL DEFAULT 0,
    "status" "InstallmentStatus" NOT NULL DEFAULT 'SCHEDULED',
    "paidAt" TIMESTAMP(3),
    "reminderSentAt" TIMESTAMP(3),

    CONSTRAINT "Installment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateReset" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "referenceRate" DECIMAL(9,6),
    "newRatePct" DECIMAL(9,6) NOT NULL,
    "appliedAt" TIMESTAMP(3),
    "noticeSentAt" TIMESTAMP(3),

    CONSTRAINT "RateReset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanStatusHistory" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT NOT NULL,
    "reason" TEXT,
    "actorId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoanStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanModification" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "requestedBy" UUID NOT NULL,
    "approvedBy" UUID,
    "twoPersonRequestId" UUID,
    "before" JSONB NOT NULL,
    "after" JSONB NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoanModification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollateralAsset" (
    "id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "ownerCustomerId" UUID,
    "ownerBusinessId" UUID,
    "country" CHAR(2) NOT NULL,
    "details" JSONB,
    "registryRef" TEXT,
    "insuranceExpiry" DATE,
    "status" "CollateralStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollateralAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollateralValuation" (
    "id" UUID NOT NULL,
    "assetId" UUID NOT NULL,
    "valueMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "method" TEXT NOT NULL,
    "valuer" TEXT NOT NULL,
    "valuationDate" DATE NOT NULL,
    "nextDue" DATE,
    "documentId" UUID,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollateralValuation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollateralLien" (
    "id" UUID NOT NULL,
    "assetId" UUID NOT NULL,
    "loanId" UUID,
    "applicationId" UUID,
    "rank" INTEGER NOT NULL DEFAULT 1,
    "maxAdvanceMinor" BIGINT,
    "ltvAtOriginationPct" DECIMAL(6,2),
    "registeredAt" TIMESTAMP(3),
    "registryRef" TEXT,
    "releasedAt" TIMESTAMP(3),

    CONSTRAINT "CollateralLien_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LtvSnapshot" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "asOf" DATE NOT NULL,
    "outstandingMinor" BIGINT NOT NULL,
    "collateralValueMinor" BIGINT NOT NULL,
    "ltvPct" DECIMAL(7,2) NOT NULL,
    "breach" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "LtvSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentTransaction" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "loanId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "direction" "PaymentDirection" NOT NULL DEFAULT 'IN',
    "kind" "PaymentKind" NOT NULL DEFAULT 'REPAYMENT',
    "method" TEXT NOT NULL,
    "intent" TEXT NOT NULL DEFAULT 'REGULAR',
    "amountMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "railReference" TEXT,
    "failureCode" TEXT,
    "valueDate" DATE,
    "receivedAt" TIMESTAMP(3),
    "reversedOfId" UUID,
    "journalEntryId" UUID,
    "reconStatus" "ReconStatus" NOT NULL DEFAULT 'UNMATCHED',
    "createdBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentAllocation" (
    "id" UUID NOT NULL,
    "paymentId" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "installmentId" UUID,
    "bucket" TEXT NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "reversed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DirectDebitMandate" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "bankAccountId" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "authorisedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMP(3),

    CONSTRAINT "DirectDebitMandate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerAccount" (
    "id" UUID NOT NULL,
    "legalEntityId" UUID NOT NULL,
    "logicalCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "AccountType" NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "treasuryAccountId" UUID,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LedgerAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalEntry" (
    "id" UUID NOT NULL,
    "seq" BIGSERIAL NOT NULL,
    "kind" TEXT NOT NULL,
    "memo" TEXT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "legalEntityId" UUID NOT NULL,
    "loanId" UUID,
    "paymentId" UUID,
    "disbursementId" UUID,
    "idempotencyKey" TEXT NOT NULL,
    "postedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valueDate" DATE NOT NULL,
    "reversesId" UUID,
    "createdBy" UUID,

    CONSTRAINT "JournalEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalLine" (
    "id" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "debitMinor" BIGINT NOT NULL DEFAULT 0,
    "creditMinor" BIGINT NOT NULL DEFAULT 0,
    "loanId" UUID,
    "memo" TEXT,

    CONSTRAINT "JournalLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExchangeRate" (
    "id" UUID NOT NULL,
    "base" CHAR(3) NOT NULL,
    "quote" CHAR(3) NOT NULL,
    "rate" DECIMAL(18,8) NOT NULL,
    "asOf" DATE NOT NULL,
    "source" TEXT NOT NULL,

    CONSTRAINT "ExchangeRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FxRealization" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "disbursementId" UUID,
    "fundingCurrency" CHAR(3) NOT NULL,
    "settlementCurrency" CHAR(3) NOT NULL,
    "loanCurrency" CHAR(3) NOT NULL,
    "rateUsed" DECIMAL(18,8) NOT NULL,
    "fundingRate" DECIMAL(18,8) NOT NULL,
    "gainLossMinor" BIGINT NOT NULL,
    "journalEntryId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FxRealization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FundingSource" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" "FundingType" NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "limitMinor" BIGINT NOT NULL,
    "utilisedMinor" BIGINT NOT NULL DEFAULT 0,
    "agreementRef" TEXT,
    "eligibility" JSONB,
    "reportingObligations" JSONB,
    "countries" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" DATE,
    "legalEntityId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FundingSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FundingAllocation" (
    "id" UUID NOT NULL,
    "fundingSourceId" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "releasedMinor" BIGINT NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FundingAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TreasuryAccount" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "accountEnc" TEXT NOT NULL,
    "accountLast4" TEXT NOT NULL,
    "legalEntityId" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TreasuryAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BankStatementLine" (
    "id" UUID NOT NULL,
    "treasuryAccountId" UUID NOT NULL,
    "importBatch" TEXT NOT NULL,
    "valueDate" DATE NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "reference" TEXT,
    "counterparty" TEXT,
    "status" "ReconStatus" NOT NULL DEFAULT 'UNMATCHED',
    "matchedPaymentId" UUID,
    "matchedDisbursementId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BankStatementLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReconciliationRun" (
    "id" UUID NOT NULL,
    "treasuryAccountId" UUID NOT NULL,
    "runBy" UUID NOT NULL,
    "matched" INTEGER NOT NULL,
    "unmatched" INTEGER NOT NULL,
    "exceptions" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReconciliationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Disbursement" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "loanId" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "beneficiaryAccountId" UUID NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "netAmountMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "settlementCurrency" CHAR(3) NOT NULL,
    "fxRate" DECIMAL(18,8),
    "status" "DisbursementStatus" NOT NULL DEFAULT 'PENDING_CHECKS',
    "loanApprovedAt" TIMESTAMP(3),
    "agreementAcceptedAt" TIMESTAMP(3),
    "conditionsSatisfiedAt" TIMESTAMP(3),
    "beneficiaryVerifiedAt" TIMESTAMP(3),
    "authorizedAt" TIMESTAMP(3),
    "instructionRecordedAt" TIMESTAMP(3),
    "reconciledAt" TIMESTAMP(3),
    "authorizedBy" UUID,
    "secondAuthorizerId" UUID,
    "executedBy" UUID,
    "twoPersonRequestId" UUID,
    "rail" TEXT,
    "railReference" TEXT,
    "instructionHash" TEXT,
    "failureReason" TEXT,
    "fundingSourceId" UUID,
    "treasuryAccountId" UUID,
    "journalEntryId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Disbursement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectionCase" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "status" "CollectionStatus" NOT NULL DEFAULT 'OPEN',
    "stage" TEXT NOT NULL DEFAULT 'EARLY',
    "assignedToId" UUID,
    "dpd" INTEGER NOT NULL DEFAULT 0,
    "arrearsMinor" BIGINT NOT NULL DEFAULT 0,
    "holdReason" TEXT,
    "lastContactAt" TIMESTAMP(3),
    "nextActionAt" TIMESTAMP(3),
    "outcome" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "CollectionCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectionAction" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "channel" TEXT,
    "templateKey" TEXT,
    "actorId" UUID,
    "outcome" TEXT,
    "detail" TEXT,
    "compliance" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollectionAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentArrangement" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "plan" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PROPOSED',
    "approvedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentArrangement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HardshipRequest" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "reasonCode" TEXT NOT NULL,
    "requestedRelief" TEXT NOT NULL,
    "monthlyIncomeMinor" BIGINT,
    "monthlyExpensesMinor" BIGINT,
    "notes" TEXT,
    "status" "HardshipStatus" NOT NULL DEFAULT 'SUBMITTED',
    "assessedBy" UUID,
    "rationale" TEXT,
    "reliefGranted" JSONB,
    "startDate" DATE,
    "endDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HardshipRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Dispute" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "paymentId" UUID,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "collectionsHold" BOOLEAN NOT NULL DEFAULT true,
    "resolution" TEXT,
    "handledBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "Dispute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LegalEscalation" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "referredBy" UUID NOT NULL,
    "legalOfficerId" UUID,
    "status" TEXT NOT NULL DEFAULT 'REFERRED',
    "notes" TEXT,
    "noticeDocumentId" UUID,
    "outcome" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LegalEscalation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecoveryRecord" (
    "id" UUID NOT NULL,
    "loanId" UUID NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "source" TEXT NOT NULL,
    "paymentId" UUID,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecoveryRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VulnerabilityFlag" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "category" TEXT NOT NULL,
    "setBy" UUID NOT NULL,
    "note" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "reviewAt" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VulnerabilityFlag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentTemplate" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "country" CHAR(2),
    "region" TEXT,
    "productCategory" "ProductCategory",
    "language" TEXT NOT NULL DEFAULT 'en',
    "version" INTEGER NOT NULL,
    "status" "TemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "content" TEXT NOT NULL,
    "requiredVariables" TEXT[],
    "legalReviewRef" TEXT,
    "approvedBy" UUID,
    "approvedAt" TIMESTAMP(3),
    "effectiveFrom" DATE,
    "effectiveTo" DATE,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GeneratedDocument" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "templateId" UUID NOT NULL,
    "templateVersion" INTEGER NOT NULL,
    "customerId" UUID NOT NULL,
    "applicationId" UUID,
    "loanId" UUID,
    "language" TEXT NOT NULL,
    "storedDocumentId" UUID,
    "contentSha256" TEXT NOT NULL,
    "variables" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PRESENTED',
    "presentedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GeneratedDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgreementSignature" (
    "id" UUID NOT NULL,
    "generatedDocumentId" UUID NOT NULL,
    "signerUserId" UUID NOT NULL,
    "signerRole" TEXT NOT NULL DEFAULT 'BORROWER',
    "method" TEXT NOT NULL,
    "documentSha256" TEXT NOT NULL,
    "documentVersion" INTEGER NOT NULL,
    "signedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,
    "userAgent" TEXT,
    "authEvidence" JSONB NOT NULL,
    "consentIds" TEXT[],

    CONSTRAINT "AgreementSignature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationTemplate" (
    "id" UUID NOT NULL,
    "event" TEXT NOT NULL,
    "channel" "Channel" NOT NULL,
    "country" CHAR(2),
    "language" TEXT NOT NULL DEFAULT 'en',
    "version" INTEGER NOT NULL DEFAULT 1,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "status" "TemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "createdBy" UUID,
    "approvedBy" UUID,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "event" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "data" JSONB,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommunicationLog" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "event" TEXT NOT NULL,
    "channel" "Channel" NOT NULL,
    "templateId" UUID,
    "toMasked" TEXT,
    "status" "CommStatus" NOT NULL DEFAULT 'QUEUED',
    "provider" TEXT,
    "providerRef" TEXT,
    "error" TEXT,
    "loanId" UUID,
    "collectionsRelated" BOOLEAN NOT NULL DEFAULT false,
    "suppressedReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommunicationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "channel" "Channel" NOT NULL,
    "category" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessageThread" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "applicationId" UUID,
    "loanId" UUID,
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "assignedToId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessageThread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" UUID NOT NULL,
    "threadId" UUID NOT NULL,
    "senderType" TEXT NOT NULL,
    "senderId" UUID,
    "body" TEXT NOT NULL,
    "attachmentDocumentIds" TEXT[],
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "seq" BIGSERIAL NOT NULL,
    "id" UUID NOT NULL,
    "ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "event" TEXT NOT NULL,
    "actorType" TEXT NOT NULL,
    "actorId" TEXT,
    "actorRole" TEXT,
    "customerId" TEXT,
    "resource" TEXT NOT NULL,
    "resourceId" TEXT,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "result" TEXT NOT NULL,
    "ip" TEXT,
    "deviceHash" TEXT,
    "sessionId" TEXT,
    "details" JSONB,
    "prevHash" TEXT NOT NULL,
    "hash" TEXT NOT NULL,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("seq")
);

-- CreateTable
CREATE TABLE "AuditAnchor" (
    "id" UUID NOT NULL,
    "fromSeq" BIGINT NOT NULL,
    "toSeq" BIGINT NOT NULL,
    "rootHash" TEXT NOT NULL,
    "archiveKey" TEXT,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditAnchor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivacyNotice" (
    "id" UUID NOT NULL,
    "country" CHAR(2) NOT NULL,
    "language" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "status" "TemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "effectiveFrom" DATE,
    "approvedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrivacyNotice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsentRecord" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "noticeVersionId" UUID,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawnAt" TIMESTAMP(3),
    "ip" TEXT,
    "channel" TEXT NOT NULL DEFAULT 'WEB',
    "evidence" JSONB,

    CONSTRAINT "ConsentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DataSubjectRequest" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "customerId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "status" "DsrStatus" NOT NULL DEFAULT 'RECEIVED',
    "details" TEXT,
    "fields" TEXT[],
    "dueAt" TIMESTAMP(3) NOT NULL,
    "extended" BOOLEAN NOT NULL DEFAULT false,
    "handledBy" UUID,
    "outcome" TEXT,
    "rejectionReason" TEXT,
    "exportDocumentId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "DataSubjectRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RetentionPolicy" (
    "id" UUID NOT NULL,
    "country" CHAR(2) NOT NULL,
    "dataCategory" TEXT NOT NULL,
    "retentionMonths" INTEGER NOT NULL,
    "trigger" TEXT NOT NULL,
    "action" TEXT NOT NULL DEFAULT 'DELETE',
    "legalBasis" TEXT,
    "approvedBy" UUID,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "RetentionPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LegalHold" (
    "id" UUID NOT NULL,
    "customerId" UUID,
    "loanId" UUID,
    "reason" TEXT NOT NULL,
    "placedBy" UUID NOT NULL,
    "placedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "releasedAt" TIMESTAMP(3),
    "releasedBy" UUID,

    CONSTRAINT "LegalHold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrossBorderTransfer" (
    "id" UUID NOT NULL,
    "fromCountry" CHAR(2) NOT NULL,
    "toCountry" CHAR(2) NOT NULL,
    "dataCategory" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "mechanism" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "vendorId" UUID,
    "approvedBy" UUID,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrossBorderTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DataBreach" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "discoveredAt" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,
    "severity" INTEGER NOT NULL DEFAULT 2,
    "categories" TEXT[],
    "recordsAffected" INTEGER,
    "countriesAffected" TEXT[],
    "status" "BreachStatus" NOT NULL DEFAULT 'DETECTED',
    "regulatorDeadlines" JSONB,
    "regulatorNotifiedAt" TIMESTAMP(3),
    "individualsNotifiedAt" TIMESTAMP(3),
    "rootCause" TEXT,
    "remediation" TEXT,
    "ownerId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "DataBreach_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Complaint" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "customerId" UUID NOT NULL,
    "country" CHAR(2) NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "loanId" UUID,
    "applicationId" UUID,
    "status" "ComplaintStatus" NOT NULL DEFAULT 'RECEIVED',
    "ackDueAt" TIMESTAMP(3) NOT NULL,
    "resolveDueAt" TIMESTAMP(3) NOT NULL,
    "acknowledgedAt" TIMESTAMP(3),
    "investigatorId" UUID,
    "resolution" TEXT,
    "redressMinor" BIGINT,
    "rootCause" TEXT,
    "vulnerable" BOOLEAN NOT NULL DEFAULT false,
    "regulatorReferred" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "Complaint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComplaintEvent" (
    "id" UUID NOT NULL,
    "complaintId" UUID NOT NULL,
    "actorType" TEXT NOT NULL,
    "actorId" UUID,
    "kind" TEXT NOT NULL,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ComplaintEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vendor" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "riskTier" INTEGER NOT NULL DEFAULT 2,
    "dataAccess" TEXT[],
    "countries" TEXT[],
    "contractRef" TEXT,
    "contractExpiry" DATE,
    "dpaSigned" BOOLEAN NOT NULL DEFAULT false,
    "certifications" TEXT[],
    "lastDueDiligenceAt" DATE,
    "nextReviewDue" DATE,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "ownerId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Vendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContinuityTest" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "scenario" TEXT NOT NULL,
    "runAt" TIMESTAMP(3) NOT NULL,
    "rtoTargetMin" INTEGER,
    "rtoActualMin" INTEGER,
    "rpoTargetMin" INTEGER,
    "rpoActualMin" INTEGER,
    "outcome" TEXT NOT NULL,
    "findings" TEXT,
    "ownerId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContinuityTest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StressTestRun" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "scenario" JSONB NOT NULL,
    "results" JSONB NOT NULL,
    "runBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StressTestRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RegulatoryReportRun" (
    "id" UUID NOT NULL,
    "definitionKey" TEXT NOT NULL,
    "country" CHAR(2),
    "legalEntityId" UUID,
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "rowCount" INTEGER NOT NULL,
    "documentId" UUID,
    "generatedBy" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'GENERATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RegulatoryReportRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutboxEvent" (
    "id" UUID NOT NULL,
    "seq" BIGSERIAL NOT NULL,
    "topic" TEXT NOT NULL,
    "aggregateType" TEXT NOT NULL,
    "aggregateId" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedBy" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_type_status_idx" ON "User"("type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "MfaDevice_credentialId_key" ON "MfaDevice"("credentialId");

-- CreateIndex
CREATE INDEX "MfaDevice_userId_kind_idx" ON "MfaDevice"("userId", "kind");

-- CreateIndex
CREATE INDEX "BackupCode_userId_idx" ON "BackupCode"("userId");

-- CreateIndex
CREATE INDEX "VerificationCode_userId_purpose_idx" ON "VerificationCode"("userId", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "LoginEvent_userId_createdAt_idx" ON "LoginEvent"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TrustedDevice_userId_deviceHash_key" ON "TrustedDevice"("userId", "deviceHash");

-- CreateIndex
CREATE INDEX "StaffRoleAssignment_userId_revokedAt_idx" ON "StaffRoleAssignment"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "AccessReviewItem_reviewId_idx" ON "AccessReviewItem"("reviewId");

-- CreateIndex
CREATE INDEX "TwoPersonRequest_status_action_idx" ON "TwoPersonRequest"("status", "action");

-- CreateIndex
CREATE INDEX "TwoPersonRequest_resourceType_resourceId_idx" ON "TwoPersonRequest"("resourceType", "resourceId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerProfile_userId_key" ON "CustomerProfile"("userId");

-- CreateIndex
CREATE INDEX "CustomerProfile_legalLastName_legalFirstName_idx" ON "CustomerProfile"("legalLastName", "legalFirstName");

-- CreateIndex
CREATE INDEX "Address_customerId_kind_idx" ON "Address"("customerId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "Business_country_registrationNumber_key" ON "Business"("country", "registrationNumber");

-- CreateIndex
CREATE INDEX "BusinessMember_businessId_idx" ON "BusinessMember"("businessId");

-- CreateIndex
CREATE INDEX "IdentityRecord_customerId_idx" ON "IdentityRecord"("customerId");

-- CreateIndex
CREATE INDEX "BankAccount_customerId_idx" ON "BankAccount"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationCase_reference_key" ON "VerificationCase"("reference");

-- CreateIndex
CREATE INDEX "VerificationCase_customerId_type_idx" ON "VerificationCase"("customerId", "type");

-- CreateIndex
CREATE INDEX "VerificationCase_status_type_idx" ON "VerificationCase"("status", "type");

-- CreateIndex
CREATE INDEX "VerificationEvent_caseId_idx" ON "VerificationEvent"("caseId");

-- CreateIndex
CREATE INDEX "Document_ownerCustomerId_kind_idx" ON "Document"("ownerCustomerId", "kind");

-- CreateIndex
CREATE INDEX "Document_applicationId_idx" ON "Document"("applicationId");

-- CreateIndex
CREATE INDEX "Document_loanId_idx" ON "Document"("loanId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentVersion_storageKey_key" ON "DocumentVersion"("storageKey");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentVersion_documentId_version_key" ON "DocumentVersion"("documentId", "version");

-- CreateIndex
CREATE INDEX "DocumentAccessEvent_documentId_createdAt_idx" ON "DocumentAccessEvent"("documentId", "createdAt");

-- CreateIndex
CREATE INDEX "DocumentRequest_applicationId_status_idx" ON "DocumentRequest"("applicationId", "status");

-- CreateIndex
CREATE INDEX "EmploymentRecord_customerId_idx" ON "EmploymentRecord"("customerId");

-- CreateIndex
CREATE INDEX "IncomeRecord_customerId_applicationId_idx" ON "IncomeRecord"("customerId", "applicationId");

-- CreateIndex
CREATE INDEX "ExpenseRecord_customerId_applicationId_idx" ON "ExpenseRecord"("customerId", "applicationId");

-- CreateIndex
CREATE INDEX "AssetRecord_customerId_applicationId_idx" ON "AssetRecord"("customerId", "applicationId");

-- CreateIndex
CREATE INDEX "LiabilityRecord_customerId_applicationId_idx" ON "LiabilityRecord"("customerId", "applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "LoanProduct_code_key" ON "LoanProduct"("code");

-- CreateIndex
CREATE INDEX "LoanProduct_category_status_idx" ON "LoanProduct"("category", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVersion_productId_version_key" ON "ProductVersion"("productId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "ProductCountry_productId_country_region_key" ON "ProductCountry"("productId", "country", "region");

-- CreateIndex
CREATE UNIQUE INDEX "PricingPolicy_productId_version_key" ON "PricingPolicy"("productId", "version");

-- CreateIndex
CREATE INDEX "DocumentRequirementRule_productId_country_idx" ON "DocumentRequirementRule"("productId", "country");

-- CreateIndex
CREATE INDEX "ComplianceProfile_status_idx" ON "ComplianceProfile"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ComplianceProfile_country_region_productCategory_key" ON "ComplianceProfile"("country", "region", "productCategory");

-- CreateIndex
CREATE UNIQUE INDEX "Application_reference_key" ON "Application"("reference");

-- CreateIndex
CREATE INDEX "Application_status_country_idx" ON "Application"("status", "country");

-- CreateIndex
CREATE INDEX "Application_customerId_idx" ON "Application"("customerId");

-- CreateIndex
CREATE INDEX "Application_assignedToId_status_idx" ON "Application"("assignedToId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ApplicationAnswer_applicationId_stepKey_key" ON "ApplicationAnswer"("applicationId", "stepKey");

-- CreateIndex
CREATE INDEX "ApplicationEvent_applicationId_createdAt_idx" ON "ApplicationEvent"("applicationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ApplicationSnapshot_applicationId_version_key" ON "ApplicationSnapshot"("applicationId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "Guarantor_inviteTokenHash_key" ON "Guarantor"("inviteTokenHash");

-- CreateIndex
CREATE INDEX "Guarantor_applicationId_idx" ON "Guarantor"("applicationId");

-- CreateIndex
CREATE INDEX "Guarantor_customerId_idx" ON "Guarantor"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "ApplicationFingerprint_applicationId_key" ON "ApplicationFingerprint"("applicationId");

-- CreateIndex
CREATE INDEX "ApplicationFingerprint_identifierBlindIdx_idx" ON "ApplicationFingerprint"("identifierBlindIdx");

-- CreateIndex
CREATE INDEX "ApplicationFingerprint_emailHash_idx" ON "ApplicationFingerprint"("emailHash");

-- CreateIndex
CREATE INDEX "ApplicationFingerprint_phoneHash_idx" ON "ApplicationFingerprint"("phoneHash");

-- CreateIndex
CREATE INDEX "ApplicationFingerprint_deviceHash_idx" ON "ApplicationFingerprint"("deviceHash");

-- CreateIndex
CREATE INDEX "ApplicationFingerprint_addressDobHash_idx" ON "ApplicationFingerprint"("addressDobHash");

-- CreateIndex
CREATE INDEX "CreditReport_applicationId_idx" ON "CreditReport"("applicationId");

-- CreateIndex
CREATE INDEX "CreditAssessment_applicationId_idx" ON "CreditAssessment"("applicationId");

-- CreateIndex
CREATE INDEX "AffordabilityAssessment_applicationId_idx" ON "AffordabilityAssessment"("applicationId");

-- CreateIndex
CREATE INDEX "ScoreResult_applicationId_kind_idx" ON "ScoreResult"("applicationId", "kind");

-- CreateIndex
CREATE INDEX "ComplianceCheckResult_applicationId_checkKey_idx" ON "ComplianceCheckResult"("applicationId", "checkKey");

-- CreateIndex
CREATE UNIQUE INDEX "UnderwritingCase_applicationId_key" ON "UnderwritingCase"("applicationId");

-- CreateIndex
CREATE INDEX "Decision_applicationId_idx" ON "Decision"("applicationId");

-- CreateIndex
CREATE INDEX "ApprovalRecord_applicationId_idx" ON "ApprovalRecord"("applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "RiskModel_kind_name_version_key" ON "RiskModel"("kind", "name", "version");

-- CreateIndex
CREATE INDEX "WatchlistEntry_sourceId_idx" ON "WatchlistEntry"("sourceId");

-- CreateIndex
CREATE INDEX "ScreeningResult_subjectId_listType_idx" ON "ScreeningResult"("subjectId", "listType");

-- CreateIndex
CREATE INDEX "ScreeningResult_status_idx" ON "ScreeningResult"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ComplianceCase_reference_key" ON "ComplianceCase"("reference");

-- CreateIndex
CREATE INDEX "ComplianceCase_type_status_idx" ON "ComplianceCase"("type", "status");

-- CreateIndex
CREATE INDEX "ComplianceCaseEvent_caseId_idx" ON "ComplianceCaseEvent"("caseId");

-- CreateIndex
CREATE INDEX "FraudAlert_status_idx" ON "FraudAlert"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Facility_reference_key" ON "Facility"("reference");

-- CreateIndex
CREATE INDEX "FacilityDrawdown_facilityId_status_idx" ON "FacilityDrawdown"("facilityId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ReferenceRateValue_name_effectiveDate_key" ON "ReferenceRateValue"("name", "effectiveDate");

-- CreateIndex
CREATE UNIQUE INDEX "Loan_loanNumber_key" ON "Loan"("loanNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Loan_applicationId_key" ON "Loan"("applicationId");

-- CreateIndex
CREATE INDEX "Loan_status_country_idx" ON "Loan"("status", "country");

-- CreateIndex
CREATE INDEX "Loan_customerId_idx" ON "Loan"("customerId");

-- CreateIndex
CREATE INDEX "Loan_nextDueDate_idx" ON "Loan"("nextDueDate");

-- CreateIndex
CREATE UNIQUE INDEX "LoanTerms_loanId_version_key" ON "LoanTerms"("loanId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "RepaymentSchedule_loanId_version_key" ON "RepaymentSchedule"("loanId", "version");

-- CreateIndex
CREATE INDEX "Installment_loanId_status_dueDate_idx" ON "Installment"("loanId", "status", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "Installment_scheduleId_number_key" ON "Installment"("scheduleId", "number");

-- CreateIndex
CREATE INDEX "LoanStatusHistory_loanId_createdAt_idx" ON "LoanStatusHistory"("loanId", "createdAt");

-- CreateIndex
CREATE INDEX "LoanModification_loanId_idx" ON "LoanModification"("loanId");

-- CreateIndex
CREATE INDEX "CollateralValuation_assetId_valuationDate_idx" ON "CollateralValuation"("assetId", "valuationDate");

-- CreateIndex
CREATE INDEX "CollateralLien_loanId_idx" ON "CollateralLien"("loanId");

-- CreateIndex
CREATE INDEX "LtvSnapshot_loanId_asOf_idx" ON "LtvSnapshot"("loanId", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentTransaction_reference_key" ON "PaymentTransaction"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentTransaction_idempotencyKey_key" ON "PaymentTransaction"("idempotencyKey");

-- CreateIndex
CREATE INDEX "PaymentTransaction_loanId_status_idx" ON "PaymentTransaction"("loanId", "status");

-- CreateIndex
CREATE INDEX "PaymentTransaction_reconStatus_idx" ON "PaymentTransaction"("reconStatus");

-- CreateIndex
CREATE INDEX "PaymentAllocation_paymentId_idx" ON "PaymentAllocation"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "DirectDebitMandate_reference_key" ON "DirectDebitMandate"("reference");

-- CreateIndex
CREATE INDEX "DirectDebitMandate_loanId_idx" ON "DirectDebitMandate"("loanId");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerAccount_legalEntityId_logicalCode_currency_treasuryAc_key" ON "LedgerAccount"("legalEntityId", "logicalCode", "currency", "treasuryAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "JournalEntry_seq_key" ON "JournalEntry"("seq");

-- CreateIndex
CREATE UNIQUE INDEX "JournalEntry_idempotencyKey_key" ON "JournalEntry"("idempotencyKey");

-- CreateIndex
CREATE INDEX "JournalEntry_loanId_idx" ON "JournalEntry"("loanId");

-- CreateIndex
CREATE INDEX "JournalEntry_kind_valueDate_idx" ON "JournalEntry"("kind", "valueDate");

-- CreateIndex
CREATE INDEX "JournalLine_accountId_idx" ON "JournalLine"("accountId");

-- CreateIndex
CREATE INDEX "JournalLine_loanId_idx" ON "JournalLine"("loanId");

-- CreateIndex
CREATE UNIQUE INDEX "ExchangeRate_base_quote_asOf_key" ON "ExchangeRate"("base", "quote", "asOf");

-- CreateIndex
CREATE INDEX "BankStatementLine_treasuryAccountId_status_idx" ON "BankStatementLine"("treasuryAccountId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Disbursement_reference_key" ON "Disbursement"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "Disbursement_loanId_key" ON "Disbursement"("loanId");

-- CreateIndex
CREATE INDEX "Disbursement_status_idx" ON "Disbursement"("status");

-- CreateIndex
CREATE UNIQUE INDEX "CollectionCase_loanId_key" ON "CollectionCase"("loanId");

-- CreateIndex
CREATE INDEX "CollectionCase_status_stage_idx" ON "CollectionCase"("status", "stage");

-- CreateIndex
CREATE INDEX "CollectionAction_caseId_createdAt_idx" ON "CollectionAction"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "HardshipRequest_loanId_status_idx" ON "HardshipRequest"("loanId", "status");

-- CreateIndex
CREATE INDEX "VulnerabilityFlag_customerId_active_idx" ON "VulnerabilityFlag"("customerId", "active");

-- CreateIndex
CREATE INDEX "DocumentTemplate_type_country_status_idx" ON "DocumentTemplate"("type", "country", "status");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentTemplate_key_country_language_version_key" ON "DocumentTemplate"("key", "country", "language", "version");

-- CreateIndex
CREATE UNIQUE INDEX "GeneratedDocument_reference_key" ON "GeneratedDocument"("reference");

-- CreateIndex
CREATE INDEX "GeneratedDocument_applicationId_type_idx" ON "GeneratedDocument"("applicationId", "type");

-- CreateIndex
CREATE INDEX "GeneratedDocument_loanId_type_idx" ON "GeneratedDocument"("loanId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationTemplate_event_channel_country_language_version_key" ON "NotificationTemplate"("event", "channel", "country", "language", "version");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

-- CreateIndex
CREATE INDEX "CommunicationLog_userId_createdAt_idx" ON "CommunicationLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "CommunicationLog_loanId_collectionsRelated_createdAt_idx" ON "CommunicationLog"("loanId", "collectionsRelated", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_channel_category_key" ON "NotificationPreference"("userId", "channel", "category");

-- CreateIndex
CREATE UNIQUE INDEX "PushToken_token_key" ON "PushToken"("token");

-- CreateIndex
CREATE INDEX "MessageThread_customerId_idx" ON "MessageThread"("customerId");

-- CreateIndex
CREATE INDEX "MessageThread_assignedToId_status_idx" ON "MessageThread"("assignedToId", "status");

-- CreateIndex
CREATE INDEX "Message_threadId_createdAt_idx" ON "Message"("threadId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AuditEvent_id_key" ON "AuditEvent"("id");

-- CreateIndex
CREATE INDEX "AuditEvent_customerId_ts_idx" ON "AuditEvent"("customerId", "ts");

-- CreateIndex
CREATE INDEX "AuditEvent_actorId_ts_idx" ON "AuditEvent"("actorId", "ts");

-- CreateIndex
CREATE INDEX "AuditEvent_resource_resourceId_idx" ON "AuditEvent"("resource", "resourceId");

-- CreateIndex
CREATE INDEX "AuditEvent_event_ts_idx" ON "AuditEvent"("event", "ts");

-- CreateIndex
CREATE UNIQUE INDEX "PrivacyNotice_country_language_version_key" ON "PrivacyNotice"("country", "language", "version");

-- CreateIndex
CREATE INDEX "ConsentRecord_customerId_purpose_idx" ON "ConsentRecord"("customerId", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "DataSubjectRequest_reference_key" ON "DataSubjectRequest"("reference");

-- CreateIndex
CREATE INDEX "DataSubjectRequest_status_dueAt_idx" ON "DataSubjectRequest"("status", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "RetentionPolicy_country_dataCategory_key" ON "RetentionPolicy"("country", "dataCategory");

-- CreateIndex
CREATE INDEX "LegalHold_customerId_idx" ON "LegalHold"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "DataBreach_reference_key" ON "DataBreach"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "Complaint_reference_key" ON "Complaint"("reference");

-- CreateIndex
CREATE INDEX "Complaint_status_resolveDueAt_idx" ON "Complaint"("status", "resolveDueAt");

-- CreateIndex
CREATE UNIQUE INDEX "OutboxEvent_seq_key" ON "OutboxEvent"("seq");

-- CreateIndex
CREATE INDEX "OutboxEvent_publishedAt_seq_idx" ON "OutboxEvent"("publishedAt", "seq");

-- AddForeignKey
ALTER TABLE "PasswordCredential" ADD CONSTRAINT "PasswordCredential_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MfaDevice" ADD CONSTRAINT "MfaDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BackupCode" ADD CONSTRAINT "BackupCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationCode" ADD CONSTRAINT "VerificationCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrustedDevice" ADD CONSTRAINT "TrustedDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffProfile" ADD CONSTRAINT "StaffProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffRoleAssignment" ADD CONSTRAINT "StaffRoleAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "StaffProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccessReviewItem" ADD CONSTRAINT "AccessReviewItem_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "AccessReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerProfile" ADD CONSTRAINT "CustomerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Address" ADD CONSTRAINT "Address_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessMember" ADD CONSTRAINT "BusinessMember_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessMember" ADD CONSTRAINT "BusinessMember_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdentityRecord" ADD CONSTRAINT "IdentityRecord_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankAccount" ADD CONSTRAINT "BankAccount_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationEvent" ADD CONSTRAINT "VerificationEvent_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "VerificationCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_ownerCustomerId_fkey" FOREIGN KEY ("ownerCustomerId") REFERENCES "CustomerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentVersion" ADD CONSTRAINT "DocumentVersion_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentAccessEvent" ADD CONSTRAINT "DocumentAccessEvent_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmploymentRecord" ADD CONSTRAINT "EmploymentRecord_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmploymentRecord" ADD CONSTRAINT "EmploymentRecord_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "Employer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductVersion" ADD CONSTRAINT "ProductVersion_productId_fkey" FOREIGN KEY ("productId") REFERENCES "LoanProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductCountry" ADD CONSTRAINT "ProductCountry_productId_fkey" FOREIGN KEY ("productId") REFERENCES "LoanProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingPolicy" ADD CONSTRAINT "PricingPolicy_productId_fkey" FOREIGN KEY ("productId") REFERENCES "LoanProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegulatoryAuthorization" ADD CONSTRAINT "RegulatoryAuthorization_legalEntityId_fkey" FOREIGN KEY ("legalEntityId") REFERENCES "LegalEntity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComplianceProfile" ADD CONSTRAINT "ComplianceProfile_legalEntityId_fkey" FOREIGN KEY ("legalEntityId") REFERENCES "LegalEntity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_productId_fkey" FOREIGN KEY ("productId") REFERENCES "LoanProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationAnswer" ADD CONSTRAINT "ApplicationAnswer_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationNote" ADD CONSTRAINT "ApplicationNote_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationSnapshot" ADD CONSTRAINT "ApplicationSnapshot_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InformationRequest" ADD CONSTRAINT "InformationRequest_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Guarantor" ADD CONSTRAINT "Guarantor_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnderwritingCase" ADD CONSTRAINT "UnderwritingCase_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Decision" ADD CONSTRAINT "Decision_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "UnderwritingCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModelValidation" ADD CONSTRAINT "ModelValidation_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "RiskModel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModelPerformanceSnapshot" ADD CONSTRAINT "ModelPerformanceSnapshot_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "RiskModel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WatchlistEntry" ADD CONSTRAINT "WatchlistEntry_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "WatchlistSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComplianceCaseEvent" ADD CONSTRAINT "ComplianceCaseEvent_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "ComplianceCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacilityDrawdown" ADD CONSTRAINT "FacilityDrawdown_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "Facility"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_productId_fkey" FOREIGN KEY ("productId") REFERENCES "LoanProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "Facility"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanTerms" ADD CONSTRAINT "LoanTerms_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepaymentSchedule" ADD CONSTRAINT "RepaymentSchedule_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Installment" ADD CONSTRAINT "Installment_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "RepaymentSchedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Installment" ADD CONSTRAINT "Installment_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RateReset" ADD CONSTRAINT "RateReset_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanStatusHistory" ADD CONSTRAINT "LoanStatusHistory_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanModification" ADD CONSTRAINT "LoanModification_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollateralValuation" ADD CONSTRAINT "CollateralValuation_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "CollateralAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollateralLien" ADD CONSTRAINT "CollateralLien_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "CollateralAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollateralLien" ADD CONSTRAINT "CollateralLien_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "PaymentTransaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_installmentId_fkey" FOREIGN KEY ("installmentId") REFERENCES "Installment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerAccount" ADD CONSTRAINT "LedgerAccount_legalEntityId_fkey" FOREIGN KEY ("legalEntityId") REFERENCES "LegalEntity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "JournalEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "LedgerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingAllocation" ADD CONSTRAINT "FundingAllocation_fundingSourceId_fkey" FOREIGN KEY ("fundingSourceId") REFERENCES "FundingSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankStatementLine" ADD CONSTRAINT "BankStatementLine_treasuryAccountId_fkey" FOREIGN KEY ("treasuryAccountId") REFERENCES "TreasuryAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Disbursement" ADD CONSTRAINT "Disbursement_beneficiaryAccountId_fkey" FOREIGN KEY ("beneficiaryAccountId") REFERENCES "BankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionCase" ADD CONSTRAINT "CollectionCase_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionAction" ADD CONSTRAINT "CollectionAction_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "CollectionCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentArrangement" ADD CONSTRAINT "PaymentArrangement_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "CollectionCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgreementSignature" ADD CONSTRAINT "AgreementSignature_generatedDocumentId_fkey" FOREIGN KEY ("generatedDocumentId") REFERENCES "GeneratedDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "MessageThread"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComplaintEvent" ADD CONSTRAINT "ComplaintEvent_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "Complaint"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
