-- "Connect your bank" (old step 8) is no longer an application step. Shift saved drafts so they resume on the same screen.
UPDATE "Application" SET "currentStep" = "currentStep" - 1 WHERE "status" = 'DRAFT' AND "currentStep" > 8;
