# Architecture
Modular monolith (NestJS) split into two deployables from one codebase: **API** (HTTP + WebSocket) and **worker** (BullMQ consumers + schedules). Modules are
global-provider NestJS modules with explicit service boundaries and an outbox for domain events, so any module can be extracted later.

```
 Browser ──(same-origin /api proxy)──> Next.js apps (public / customer / admin)
                                         │  httpOnly session cookie + CSRF double-submit
                                         ▼
   API (NestJS) ── PostgreSQL main (ledger, loans, applications…, append-only triggers)
        │      └─ PostgreSQL VAULT (separate DB/role/KMS key): protected identifiers only
        ├── Redis (BullMQ queues, rate limits, MFA challenges, realtime pub/sub)
        ├── Object storage (documents are app-encrypted BEFORE upload; WORM bucket for audit anchors)
        ├── KMS (AWS KMS / HSM-backed): envelope keys per record; local KMS refused in production
        └── Integration ports (credit bureau, identity source, bank verification, payment rails) — sandbox adapters guarded
   Worker ── application pipeline · daily servicing · AML monitor/rescreen · outbox relay · audit anchor · retention · key rotation · model monitoring
```
Key design rules (all enforced in code): money = integer minor units (BigInt in DB); rates = Decimal; ledger append-only & balanced (DB triggers); corrections = reversing entries;
every decision pins the product version & compliance profile used; configuration (not code) defines countries, products, fees, documents, eligibility.
Module map (blueprint §10.2 → `apps/api/src/modules`): identity, authentication, authorization, customers, regulatory-config (countries), products, applications, documents, verification,
credit-assessment (credit+affordability), underwriting, risk-management (models+fraud), aml-compliance (screening+cases), loan-origination (disbursement), loan-servicing, repayment,
collections, accounting, treasury, agreements, notifications, messaging, audit, privacy, complaints, reporting, governance; infrastructure: database, encryption (KMS/vault), storage, redis, queue, realtime, monitoring.


## One URL, one web app
```
https://app.example.com/            public site (default for everyone)
https://app.example.com/login       ONE sign-in page for customers and staff
https://app.example.com/portal/*    customer portal   } same Next.js app (apps/web),
https://app.example.com/admin/*     staff console     } separate route trees + layouts
https://app.example.com/api/*       API (proxied by the web app to the API service)
```
* **Role decides the destination.** `POST /auth/sign-in` looks up the account type (unknown e-mail ⇒ customer path, so responses are identical) and returns `{audience, redirectTo}`; MFA and first-time staff enrolment return the same. A `?next=` deep link is honoured only inside the area the role may use.
* **Two gates for wrong-area access.** `apps/web/src/middleware.ts` checks session-cookie *presence*: `/admin` without a staff cookie goes to `/portal` (customer) or `/login`; `/portal` without a customer cookie goes to `/admin` (staff) or `/login`. Each area's `AuthGate` then validates the session with the API (`/auth/me`, `/admin/auth/me`), and the API enforces permissions on every call.
* **Sessions** stay separate audiences (`cust_*` vs `staff_*` cookies, different lifetimes/limits). API prefixes `/auth` (customer) and `/admin/*` (staff) are unchanged; only login/reset/verify are unified.
* The public header shows "My dashboard"/"Open console" when a session exists.
* Code layout: `src/app/(public)` public pages · `src/app/portal` · `src/app/admin` · `src/components/{portal,admin}` and `src/lib/{portal,admin}` are namespaced per area.
* **Deployables:** `web` and `api`. The API runs the background jobs in-process (`RUN_WORKER=true`); set it to `false` and run `node dist/worker.js` as its own service only when you need to scale them separately.
