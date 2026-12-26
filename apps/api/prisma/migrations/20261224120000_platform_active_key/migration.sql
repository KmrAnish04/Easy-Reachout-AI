-- AlterTable
ALTER TABLE "ai_credentials" ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT false;

-- Hand-written constraints (Prisma can't express them)
-- Only a platform key that hasn't been revoked can be the active one.
ALTER TABLE "ai_credentials" ADD CONSTRAINT "ai_credentials_active_check"
    CHECK (NOT "is_active" OR ("owner_type" = 'PLATFORM' AND "status" <> 'REVOKED'));

-- At most one active key for the whole app.
CREATE UNIQUE INDEX "ai_credentials_one_active_platform_key"
    ON "ai_credentials" ("owner_type") WHERE "is_active";
