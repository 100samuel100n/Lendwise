# Build status — what is complete, partial, and missing

Legend: ✅ implemented in code · 🟡 partial · ❌ not built · 🔬 verified by executed tests in the build sandbox

## Verification actually performed
* 🔬 `packages/engine`: 21 unit tests pass (amortisation, odd first period, balloon/IO, re-amortisation, EU vs US-RegZ APR identities, allocation waterfall, balanced journals, accrual ties to schedule, delinquency, settlement, rules, delegation/segregation, fuzzy name matching, ICAO MRZ, scorecard reason codes, PSI/Gini/KS).
* 🔬 `packages/shared`: identifier checksum validators tested against published reference samples (IT, ES, CA, NL, NZ, AU, PT, SE, CH, FI, BE, DE + US/GB formats).
* 🔬 `apps/api` crypto: envelope encryption (AAD binding, tamper detection, per-record DEK, rewrap, blind index) tested.
* 🔬 Prisma schema: 128 models / 43 enums pass a structural checker (types, relation back-references); Prisma field-name and import cross-reference scans pass.
* 🔬 Syntax of every TypeScript/TSX file parses (checked with the TypeScript compiler); `packages/engine` and `packages/shared` compile.
* ❌ NOT done: `tsc`/`next build` of the API or any web app, `prisma validate/migrate`, running the stack, API/e2e/UI tests, browser testing, accessibility audit, load test, penetration test.
  **Expect compile/type errors and a debugging pass before first run.** The database migrations are not pre-generated (run `prisma migrate dev`).

## Complete (code written, per blueprint)
✅ Finance engine · ✅ 24 country definitions with identifier rules & regions (US states, CA provinces, UK nations, AU states, DE Länder) · ✅ compliance matrix with two-person activation & kill switch
✅ Products (versioned, maker-checker, pricing policy, public calculator using the real pricing engine) · ✅ Identity/auth (sessions, CSRF, argon2id, lockout, TOTP, passkeys, backup codes, SMS OTP, step-up, anomaly detection, break-glass, access reviews, offboarding, role SoD)
✅ RBAC+ABAC, two-person approvals, delegation of authority · ✅ Vault tokenisation (separate DB) with two-person reveal, blind-index dedupe, crypto-shredding · ✅ Document pipeline (magic-byte sniff, image re-encode, PDF active-content reject, ClamAV, per-file envelope encryption, signed short-lived downloads, integrity re-check, write-only ID evidence)
✅ 12-step application wizard (dynamic requirements) · ✅ post-submission pipeline (compliance checks, screening, identity confidence, fraud, credit, affordability, routing) · ✅ underwriting workspace & multi-level approval with SoD · ✅ offers, e-signature evidence (step-up, hash), acceptance
✅ Sanctions/PEP screening engine (own implementation, OFAC SDN parser, pg_trgm retrieval) · ✅ AML monitoring rules · ✅ compliance cases · ✅ model governance (validate/approve/monitor) · ✅ fraud rules & alerts
✅ Origination readiness, disbursement 7-step gate, authoriser≠executor, high-value two-person, FX realisation entry · ✅ loan activation, schedule versions · ✅ payments (idempotent, waterfall, suspense, reversal, refund, early settlement) · ✅ double-entry ledger with DB-enforced balance & immutability, trial balance, loan tie-out
✅ Daily servicing batch (accrual, due dates, penalties, DPD/status, reminders, LTV snapshots) · ✅ collections with conduct controls (hours, weekly cap, holds) · ✅ hardship, disputes, restructure/rate-reset/payment holiday/capitalisation, waivers, charge-off, recoveries
✅ Treasury funding capacity reservation, statement import & reconciliation · ✅ Audit hash chain + verification + WORM anchoring job · ✅ Privacy (consent ledger, DSR clocks, export, erasure, retention job, legal holds, breach register, transfer register) · ✅ complaints · ✅ secure messaging · ✅ reporting (overview, portfolio, stress test, regulatory CSV extracts, outbox→warehouse landing)
✅ Governance registers (vendors, regulatory change, continuity, delegation, settings, FX) · ✅ three web apps (public 15 pages, customer 30, admin 40 files) · ✅ Docker/compose, Terraform reference, CI, backup-restore test script

## Added in the latest pass ✅ (code written; not compiled or run — see verification)
* **One URL, one web app.** `apps/web` serves the public site at `/`, the customer portal at `/portal` and the staff console at `/admin` (the three former apps were merged; role decides the area, middleware + AuthGate enforce it). The worker runs inside the API (`RUN_WORKER`). One sign-in page (`/login`); the API picks the audience from the account type and returns where to go (`/portal/dashboard` or `/admin`). Pages of the wrong area redirect to the right one. See ARCHITECTURE → "One URL".
* **Providers:** SMS = Telnyx (`TELNYX_API_KEY`, `TELNYX_FROM_NUMBER`, `TELNYX_MESSAGING_PROFILE_ID`), e-mail = Resend, storage = Backblaze B2 (S3-compatible). Dev uses console/local; production refuses console/local.
* **Country dropdowns** always populated (bundled data); live availability layered on top.
* **Collateral registry** (assets, append-only valuations, liens with computed LTV, release) — staff + customer declare. **Guarantors** (invite → consent bound to the invited e-mail → staff verify → release). **Business KYB/UBO** staff review with automated checklist and human decision. **Facilities** (limit, computed availability, drawdown request/approve/fund, freeze/close). **Variable-rate** reference-rate records, nightly reset proposals with notice, two-person apply. **PDF** statements, receipts, closure certificates. **Notification templates** admin (maker-checker, placeholder allow-list). **Refinance quote** endpoint.

## Partial 🟡
* Refinancing: application can reference the loan being refinanced and a quote is available; **automatic settle-and-close of the old loan from new-loan proceeds is not built** (do it as a normal early-settlement payment for now).
* Facilities: availability and drawdown approval are built; originating the loan for an approved drawdown is still the normal application flow, then "Link loan". Invoice financing, merchant cash-flow, HELOC and construction-draw products are catalogue entries only.
* Multi-currency: per-currency ledger accounts, FX realisation entry, reporting conversion; **no revaluation, no cross-currency settlement workflow**.
* Document classification / OCR / extraction: not implemented — identity inspection uses declared data + MRZ; otherwise routes to manual review.
* Liveness: selfie upload + manual comparison only; no provider.
* Notifications: e-mail (Resend), SMS (Telnyx) and in-app; **push not implemented**.
* Admin configuration screens for compliance profiles/products/templates and the new registers use **JSON editors**, not guided forms.
* Direct debit: mandate record + sandbox rail; no mandate lifecycle/scheme specifics (SEPA/Bacs/ACH).
* i18n: English UI only.
* Data residency: one stack per region (Terraform); no cross-region routing logic.
* WebSocket: Next rewrites do not proxy WS upgrades in standalone mode → portals fall back to polling unless the edge routes `/ws` to the API.
* Tests: engine/shared/crypto only. No API integration, e2e or UI tests.
* Terraform: ALB listeners/target groups, ACM, Route53, secrets wiring are TODO; never `validate`d. S3 resources were removed (B2 replaces them).

## Not built / cannot be built here ❌
* Real authoritative integrations (credit bureaus, national eID/registries, bank-account ownership, payment rails, qualified e-signature): **interfaces + sandbox adapters only**, each market needs its own provider contract and adapter.
* ML models (only transparent scorecards/rules), advanced analytics warehouse beyond the JSONL landing zone, full-text search engine.
* Legal/regulatory content: **no country's rules are asserted as correct.** Compliance profiles are DRAFT; templates are marked "NOT LEGAL TEXT"; retention periods, rate/fee caps, collections hours, complaint SLAs, disclosure wording must be supplied and signed off by local counsel before any market is activated.
* Licences/authorisations, SOC 2 / ISO 27001 evidence, penetration test, DPIA, vendor DPAs, BCP/DR exercises.
