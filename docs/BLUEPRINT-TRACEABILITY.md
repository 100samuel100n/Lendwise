# Blueprint traceability
Status: ✅ built · 🟡 partial · ❌ not built. Paths relative to `apps/api/src/modules` unless noted. See STATUS.md for detail.

| Blueprint area | Status | Where |
|---|---|---|
| Public website (country selector, loan divisions, calculator, rates/fees, security, regulatory, FAQ, complaints) | ✅ (English only) | `apps/web/src/app/(public)` |
| Customer portal (dashboard, profile, applications, loans, payments, documents, messages, security, privacy, support) | ✅ | `apps/web/src/app/portal` |
| Admin portal (underwriting, verification, compliance, AML, fraud, loans, collections, finance, treasury, config, audit, privacy, complaints, reports, models, IAM) | ✅ (JSON editors for config) | `apps/web/src/app/admin` |
| Six lending divisions & product types | ✅ catalogue; 🟡 revolving/invoice/MCA servicing | `packages/shared/src/catalogue.ts`, `products` |
| Country/regional compliance matrix, kill switch, region-level (US/CA/UK/AU/DE) | ✅ | `regulatory-config`, `packages/shared/src/countries.ts` |
| Identifier rules (restricted-purpose gating, checksums) | ✅ | `packages/shared/src/identifiers.ts`, `customers` |
| Registration minimal; sensitive IDs only at identity step | ✅ | `authentication`, `applications` |
| 12-step application, dynamic requirements, "why we ask" | ✅ | `applications`, `components/wizard` |
| Identity: inspection ≠ authoritative, confidence score, manual review | ✅ (adapters sandbox; no OCR/liveness provider) | `verification`, `packages/engine/src/doc-inspection.ts` |
| Credit assessment, separate affordability service, stress scenarios | ✅ | `credit-assessment`, `engine/affordability.ts` |
| Underwriting, delegation of authority, SoD, explainable declines, human review | ✅ | `underwriting`, `authorization` |
| Risk: separate identity/fraud/credit scores; model governance & monitoring | ✅ (no ML) | `risk-management` |
| AML: screening, PEP, cases, monitoring, rescreening | ✅ (lists must be loaded) | `aml-compliance` |
| Agreements, versioned approved templates, e-signature evidence | ✅ (no qualified e-sign) | `agreements` |
| Disbursement 7-step gate, maker-checker, treasury capacity | ✅ | `loan-origination`, `treasury` |
| Loan servicing: schedules, accrual, status engine, restructure, rate reset | ✅ / 🟡 auto-resets | `loan-servicing`, `engine` |
| Payments: waterfall, suspense, reversal, refund, early settlement | ✅ | `repayment` |
| Ledger: double-entry, immutable, reconciliation, FX | ✅ / 🟡 revaluation | `accounting`, `prisma/sql/hardening.sql` |
| Collections conduct controls, hardship, disputes, legal escalation, vulnerability | ✅ | `collections`, `customers` |
| Notifications (email/SMS/in-app/secure message; no sensitive content) | ✅ / 🟡 push, template UI | `notifications`, `messaging` |
| Security: tiers, vault, KMS, MFA/passkeys, step-up, sessions, upload safety, audit chain | ✅ | `infrastructure/encryption`, `authentication`, `documents`, `audit` |
| Privacy: consents, DSR, erasure, retention, holds, breaches, transfers | ✅ | `privacy` |
| Complaints, vendor risk, regulatory change, BCP/DR registers | ✅ | `complaints`, `governance` |
| Reporting: portfolio, concentration, NPL, stress test, regulatory extracts, warehouse export | ✅ / 🟡 regulator templates | `reporting` |
| Business lending / beneficial owners | 🟡 (data + customer UI; no KYB workflow) | `customers` |
| Collateral registry, mortgage intelligence | 🟡 (schema, LTV job; no registry UI/API) | `loan-servicing/servicing.jobs.ts` |
| Guarantors, refinancing, repeat borrowers | 🟡 (schema/gates only) | `loan-origination` |
| AI-assisted underwriting / document classification / anomaly ML | ❌ (transparent scorecards only) | — |
| Multi-entity reporting | 🟡 (legal entity per ledger; filters limited) | `accounting`, `reporting` |
| Infrastructure: Docker, Railway configs, AWS Terraform, CI, backup-restore test | ✅ / 🟡 Terraform TODOs | `infrastructure`, `apps/*/railway.json` |
| Dedicated compliance case management | ✅ | `aml-compliance` |

| Added in latest pass | Status | Where |
|---|---|---|
| Single URL, role-based routing, unified login | ✅ (uncompiled) | `apps/web/src/app/(public)/(auth)`, `apps/api/.../authentication/auth.controller.ts` |
| Collateral registry / valuations / liens | ✅ | `modules/credit-extensions/collateral.service.ts`, admin `/collateral`, customer `/collateral` |
| Guarantor workflow | ✅ | `guarantors.service.ts`, customer `/guarantee`, `/applications/[id]/guarantors` |
| Business KYB / UBO review | ✅ | `business-kyb.service.ts`, admin `/businesses` |
| Facilities and drawdown availability | ✅ | `facilities.service.ts`, admin `/facilities`, customer `/facilities` |
| Variable-rate resets | ✅ | `rates.service.ts`, admin `/rates` |
| PDF statements / receipts / closure certificates | ✅ | `statements.service.ts` |
| Notification template admin | ✅ | `notification-templates.service.ts`, admin `/notification-templates` |
