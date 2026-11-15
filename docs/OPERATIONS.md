# Operations runbook (starter)
* **Daily**: worker `servicing/daily` 02:00 UTC (idempotent; safe to re-run). Check dashboard: stale watch-lists, DSR/complaint overdue, pending approvals, reconciliation exceptions.
* **Hourly**: audit anchor to WORM bucket; **weekly**: retention run, vault key rotation; **monthly**: model PSI/Gini snapshot.
* **Incidents**: breach register (privacy → Breaches) computes starting regulator clocks; break-glass for emergency read access; kill switch per market in Countries.
* **Backups**: `infrastructure/scripts/backup-restore-test.sh` (restore-tests both DBs); verify the audit chain after restore; record results under Governance → Continuity tests.
* **Ledger**: trial balance must balance per currency; `GET /admin/ledger/loans/:id/reconcile` ties sub-ledger to GL.
* **Go-live gate**: legal sign-off of every profile/template/retention rule; real integrations; penetration test; DR exercise; DPIA; vendor DPAs.
