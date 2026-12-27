-- Additive migration: add customer soft-archive columns and prevent cascading deletes on financial history.
-- Safe to run on an existing database with live records (no data is removed).

ALTER TABLE "customers"
  ADD COLUMN IF NOT EXISTS "is_archived" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "archived_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "archived_reason" text;

CREATE INDEX IF NOT EXISTS "customers_is_archived_idx"
  ON "customers" ("is_archived");

-- Change ledger_transactions.customer_id foreign key from ON DELETE CASCADE to ON DELETE RESTRICT
ALTER TABLE "ledger_transactions"
  DROP CONSTRAINT IF EXISTS "ledger_transactions_customer_id_customers_id_fk";

ALTER TABLE "ledger_transactions"
  ADD CONSTRAINT "ledger_transactions_customer_id_customers_id_fk"
  FOREIGN KEY ("customer_id") REFERENCES "customers"("id")
  ON DELETE RESTRICT ON UPDATE NO ACTION;
