-- Bank account notification email + richer location data on sessions and login events
ALTER TABLE "BankAccount" ADD COLUMN "notificationEmail" TEXT;
ALTER TABLE "Session" ADD COLUMN "geo" JSONB;
ALTER TABLE "LoginEvent" ADD COLUMN "geo" JSONB;
