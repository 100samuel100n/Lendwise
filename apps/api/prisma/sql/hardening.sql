-- =====================================================================================================
-- Database hardening. Run AFTER `prisma migrate deploy` (npm run db:harden). Idempotent.
-- Enforces in the DATABASE what the application also enforces: immutable ledger/audit/signatures,
-- balanced double-entry, non-negative money, search indexes, and least-privilege roles.
-- =====================================================================================================
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- 1. Append-only tables: no UPDATE / DELETE / TRUNCATE ----------
CREATE OR REPLACE FUNCTION forbid_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only (% blocked). Use a correcting entry instead.', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['"JournalEntry"','"JournalLine"','"AuditEvent"','"AgreementSignature"','"VerificationEvent"','"DocumentAccessEvent"','"LoanStatusHistory"','"ApplicationSnapshot"','"ApprovalRecord"','"Decision"']
  LOOP
    BEGIN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_no_update ON %s', t);
      EXECUTE format('CREATE TRIGGER trg_no_update BEFORE UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION forbid_mutation()', t);
      EXECUTE format('DROP TRIGGER IF EXISTS trg_no_truncate ON %s', t);
      EXECUTE format('CREATE TRIGGER trg_no_truncate BEFORE TRUNCATE ON %s FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation()', t);
    EXCEPTION WHEN undefined_table THEN
      RAISE NOTICE 'skip %', t;
    END;
  END LOOP;
END $$;

-- ---------- 2. Double-entry: every journal entry must balance (checked at COMMIT) ----------
CREATE OR REPLACE FUNCTION assert_journal_balanced() RETURNS trigger AS $$
DECLARE d numeric; c numeric; n int;
BEGIN
  SELECT COALESCE(SUM("debitMinor"),0), COALESCE(SUM("creditMinor"),0), COUNT(*) INTO d, c, n
    FROM "JournalLine" WHERE "entryId" = NEW."entryId";
  IF n < 2 OR d <> c OR d = 0 THEN
    RAISE EXCEPTION 'Journal entry % is unbalanced or empty (debits %, credits %, lines %)', NEW."entryId", d, c, n
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_journal_balanced ON "JournalLine";
CREATE CONSTRAINT TRIGGER trg_journal_balanced AFTER INSERT ON "JournalLine"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION assert_journal_balanced();

-- ---------- 3. Money sanity constraints ----------
DO $$
BEGIN
  ALTER TABLE "JournalLine" DROP CONSTRAINT IF EXISTS chk_line_nonneg;
  ALTER TABLE "JournalLine" ADD CONSTRAINT chk_line_nonneg CHECK ("debitMinor" >= 0 AND "creditMinor" >= 0 AND NOT ("debitMinor" > 0 AND "creditMinor" > 0));
  ALTER TABLE "Loan" DROP CONSTRAINT IF EXISTS chk_loan_principal;
  ALTER TABLE "Loan" ADD CONSTRAINT chk_loan_principal CHECK ("outstandingPrincipalMinor" >= 0 AND "originalPrincipalMinor" > 0);
  ALTER TABLE "PaymentTransaction" DROP CONSTRAINT IF EXISTS chk_payment_amount;
  ALTER TABLE "PaymentTransaction" ADD CONSTRAINT chk_payment_amount CHECK ("amountMinor" > 0);
  ALTER TABLE "Installment" DROP CONSTRAINT IF EXISTS chk_installment_paid;
  ALTER TABLE "Installment" ADD CONSTRAINT chk_installment_paid CHECK ("paidPrincipalMinor" <= "principalMinor" AND "paidInterestMinor" <= "interestMinor" + "accruedInterestMinor" + 1 AND "paidPrincipalMinor" >= 0);
  ALTER TABLE "FundingSource" DROP CONSTRAINT IF EXISTS chk_funding_limit;
  ALTER TABLE "FundingSource" ADD CONSTRAINT chk_funding_limit CHECK ("utilisedMinor" >= 0 AND "utilisedMinor" <= "limitMinor");
  ALTER TABLE "LoanProduct" DROP CONSTRAINT IF EXISTS chk_product_bounds;
  ALTER TABLE "LoanProduct" ADD CONSTRAINT chk_product_bounds CHECK ("minAmountMinor" > 0 AND "maxAmountMinor" >= "minAmountMinor" AND "minTermPeriods" >= 1 AND "maxTermPeriods" >= "minTermPeriods");
EXCEPTION WHEN undefined_table THEN RAISE NOTICE 'tables not yet migrated'; END $$;

-- One active ledger account per (entity, logical code, currency, treasury account) even when treasury account is NULL
CREATE UNIQUE INDEX IF NOT EXISTS uq_ledger_account_logical
  ON "LedgerAccount" ("legalEntityId", "logicalCode", "currency", COALESCE("treasuryAccountId", '00000000-0000-0000-0000-000000000000'::uuid));

-- A loan can only be sold under an ACTIVE product version; single active collection case etc. enforced by unique keys.

-- ---------- 4. Audit hash-chain verification helper (used by auditors / monitoring) ----------
CREATE OR REPLACE FUNCTION audit_chain_broken(from_seq bigint DEFAULT 0)
RETURNS TABLE(seq bigint, expected_prev text, actual_prev text) AS $$
  SELECT a.seq, LAG(a.hash) OVER (ORDER BY a.seq), a."prevHash"
  FROM "AuditEvent" a WHERE a.seq >= from_seq
$$ LANGUAGE sql STABLE;
-- (Callers filter rows where expected_prev IS DISTINCT FROM actual_prev; the first row of a range is ignored.)

-- ---------- 5. Search indexes (PostgreSQL search initially; move to a dedicated engine later) ----------
CREATE INDEX IF NOT EXISTS idx_application_reference_trgm ON "Application" USING gin ("reference" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_loan_number_trgm ON "Loan" USING gin ("loanNumber" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_customer_name_trgm ON "CustomerProfile" USING gin ((coalesce("legalFirstName",'') || ' ' || coalesce("legalLastName",'')) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_user_email_trgm ON "User" USING gin ("email" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_watchlist_names_gin ON "WatchlistEntry" USING gin ("normalizedNames");

-- ---------- 6. Least-privilege roles (names configurable; passwords set out-of-band via secrets manager) ----------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lending_app') THEN CREATE ROLE lending_app NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lending_readonly_audit') THEN CREATE ROLE lending_readonly_audit NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lending_reporting') THEN CREATE ROLE lending_reporting NOLOGIN; END IF;
END $$;
GRANT USAGE ON SCHEMA public TO lending_app, lending_readonly_audit, lending_reporting;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO lending_app;
-- The application role can never rewrite history even if an application bug tries:
REVOKE UPDATE, DELETE, TRUNCATE ON "JournalEntry", "JournalLine", "AuditEvent", "AgreementSignature" FROM lending_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO lending_app;
GRANT SELECT ON "AuditEvent", "JournalEntry", "JournalLine", "LedgerAccount" TO lending_readonly_audit;
-- Reporting role: pseudonymised views only (never base tables with PII)
CREATE OR REPLACE VIEW reporting_loans AS
  SELECT l."id", l."country", l."region", l."currency", l."status", l."originalPrincipalMinor", l."outstandingPrincipalMinor", l."annualRatePct", l."aprPct",
         l."frequency", l."termPeriods", l."commencementDate", l."maturityDate", l."dpd", l."productId", p."category", p."code" AS "productCode"
  FROM "Loan" l JOIN "LoanProduct" p ON p."id" = l."productId";
CREATE OR REPLACE VIEW reporting_applications AS
  SELECT a."id", a."country", a."region", a."currency", a."status", a."amountMinor", a."termPeriods", a."submittedAt", a."decidedAt", a."productId"
  FROM "Application" a;
GRANT SELECT ON reporting_loans, reporting_applications TO lending_reporting;
