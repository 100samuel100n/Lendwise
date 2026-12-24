# International Digital Lending Platform

A modular monorepo implementing the blueprint in `LOAN_PLATFORM.txt`: a regulated, multi-country lending platform with a public website,
customer portal, internal admin portal, and a NestJS API + background worker. **Read `docs/STATUS.md` first — it states exactly what is
complete, what is partial and what is not built.** This code was authored without network access: it has NOT been compiled end-to-end,
run against a database, penetration-tested or legally reviewed.

## Layout
```
apps/api               NestJS modular monolith (HTTP API) + worker.ts (queue consumers, daily servicing batch)
apps/web               Next.js — ONE app: public site (/), customer portal (/portal), staff console (/admin); role decides the area
packages/engine        Pure TypeScript finance engine (schedules, APR, affordability, allocation, ledger postings, scoring, rules…) — tested
packages/shared        Enums, 24 country definitions, identifier validators (checksums), RBAC permissions, zod contracts — tested
packages/ui            Design system + step-up authentication dialog
packages/api-client    Typed fetch client (CSRF, device id, step-up retry) + hooks
infrastructure/        docker-compose (dev), Terraform (AWS, per-region), scripts, CI in .github/workflows
docs/                  ARCHITECTURE, SECURITY, COMPLIANCE, DEPLOYMENT, OPERATIONS, BLUEPRINT-TRACEABILITY, STATUS
```

## First run (development)
```bash
cp .env.example apps/api/.env                 # then fill secrets:  node infrastructure/scripts/gen-secrets.mjs
docker compose up -d                          # postgres (main), postgres (vault), redis, clamav
npm install
npm run build:packages                        # engine + shared (CJS)
npm run db:generate                           # prisma clients (main + vault)
cd apps/api
npx prisma migrate dev --name init                                        # main DB   (first run generates migrations)
npx prisma migrate dev --schema prisma/vault/schema.prisma --name init    # vault DB
cd ../.. && npm run db:harden                 # immutability triggers, balanced-journal constraint, roles, search indexes
SEED_DEMO=true BOOTSTRAP_ADMIN_EMAIL=you@example.com npm run db:seed     # prints a one-time admin password-reset link
npm run dev:api &  npm --prefix apps/api run start:worker &
```
**Open https://lendwise-production-65e8c413.up.railway.app — that is the only URL.** `/` is the public site, `/login` signs everyone in and routes by role (customers → `/portal`, staff → `/admin`). The API listens on 4000 and is proxied behind 3000 (`/api`). In development e-mail and SMS are printed in the API log (`EMAIL_PROVIDER=console`, `SMS_PROVIDER=console`) and files go to local disk.
Sign in with the seed link from the admin e-mail log line (`/reset-password?token=…`); you will be forced to enrol an authenticator app. Expect a short round of compile fixes on first build (see STATUS.md).

## Safe-by-default behaviours (by design)
* No market is lendable until a compliance profile is complete, legally referenced, submitted and activated by a *different* person.
* Production refuses: local KMS, console SMS, sandbox adapters, missing malware scanning, non-`__Host-` cookies.
* Unapproved agreement/disclosure templates are never shown to customers.
* Sandbox integrations (credit bureau, ID source, bank verification, payment rails) return **simulated** results and are labelled so.

## Production providers
| Concern | Provider | Settings |
|---|---|---|
| SMS | Telnyx | `SMS_PROVIDER=telnyx`, `TELNYX_API_KEY`, `TELNYX_FROM_NUMBER`, `TELNYX_MESSAGING_PROFILE_ID` |
| E-mail | Resend | `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM` (verified domain) |
| Files | Backblaze B2 | `STORAGE_PROVIDER=b2`, `B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_ENDPOINT`, `B2_BUCKET_DOCUMENTS`, `B2_BUCKET_AUDIT_ARCHIVE` (private buckets) |

Next.js bakes its proxy targets in at **build** time: set `API_URL`, `CUSTOMER_PORTAL_INTERNAL_URL` and `ADMIN_PORTAL_INTERNAL_URL` when building the public app, and `API_URL` for the portals.

## Databases
Local: `docker compose up -d` (main on 5434, vault on 5433). Hosted (e.g. **Neon**): create one project; use its *direct* connection string for `DATABASE_URL`, and a second database in it (own role) — or a second project — for `VAULT_DATABASE_URL`. Keep `?sslmode=require`.


## Customer bank-linking stage

The customer application wizard now includes a **Connect your bank** step after financial documentation. The step uses the replacement banking package under `apps/web/public/open-banking/`, renders its country/bank picker in the customer portal design system, and opens the selected bank's hosted simulation inside an in-page dialog. A successful simulated link stores only non-sensitive link metadata in the `BANK_LINK` application answer and returns the customer to `/portal/dashboard`.

The included banking package is a local simulation, not a live open-banking integration. Do not enter real banking credentials. The supplied package currently contains 22 country hubs; the available bank list is limited to those countries. A production connection requires a regulated open-banking provider and server-side consent/token/data handling.
