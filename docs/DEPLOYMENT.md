# Deployment
**Environments**: separate dev / staging / production, separate credentials, no production data outside production (seed data is synthetic).
**Railway (supported for dev/staging/pilot)**: one service per app using `apps/*/railway.json` (+ `apps/api/railway.worker.json` for the worker), Railway Postgres ×2 (main + vault — never share one DB/role), Redis, a private bucket, private networking between services, `preDeployCommand` runs migrations + hardening.
Limits to weigh before regulated production: no customer-managed KMS/HSM (use `KMS_PROVIDER=aws` with AWS KMS over the internet, or add Vault Transit), limited regions (data-residency), no native WAF/Object-Lock (front with Cloudflare; archive audit anchors to S3 Object Lock), DB features (PITR, Multi-AZ) differ — confirm against your regulator's outsourcing/operational-resilience expectations.
**AWS (recommended for production)**: `infrastructure/terraform` — per-region stack (VPC with no-internet data subnets, Multi-AZ RDS ×2 with separate KMS keys, encrypted Redis, private S3 + Object-Lock audit bucket, KMS keys per purpose, WAF, ECS Fargate, alarms). Finish the TODOs (listeners, ACM, Route53, secrets injection, GuardDuty, org CloudTrail), run `terraform validate/plan`, and have it reviewed.
**Edge**: route `/api/*` and `/ws/*` per portal host to the API; apply per-country data-residency by serving each region's customers from that region's stack.
**Release**: CI builds images, `prisma migrate deploy`, `db:harden`, canary, rollback via ECS circuit breaker.


## Single public URL, providers
Deploy two services — `web` (public site + /portal + /admin) and `api` (with background jobs in-process) — and expose only `web`. Set `PUBLIC_WEB_URL`, `RP_ID` (the domain) and `WEBAUTHN_ORIGINS` on the API; set `API_URL` for the web build. Providers: see README. See docs/GO-LIVE-RAILWAY.md for a step-by-step on Railway + Neon.
