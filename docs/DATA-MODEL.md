# Data model
`apps/api/prisma/schema.prisma` — 128 models / 43 enums in 18 domains (IAM, customers, verification, documents, finance, products, regulatory config, applications, scoring/underwriting,
AML/fraud, loans/servicing, collateral, payments/ledger, disbursement/treasury, collections, agreements, notifications/messaging, audit/privacy/governance).
`prisma/vault/schema.prisma` — separate vault database (ProtectedIdentifier, VaultAccessEvent).
Append-only (trigger-enforced): JournalEntry, JournalLine, AuditEvent, AgreementSignature, VerificationEvent, DocumentAccessEvent, LoanStatusHistory, ApplicationSnapshot, ApprovalRecord, Decision.
