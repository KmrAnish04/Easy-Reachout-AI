-- Enable CITEXT extension for case-insensitive text columns
CREATE EXTENSION IF NOT EXISTS citext;

-- Convert email column to CITEXT for case-insensitive comparisons
ALTER TABLE "users" ALTER COLUMN "email" TYPE citext;

-- Recreate unique index to ensure it uses the new CITEXT type
DROP INDEX IF EXISTS "users_email_key";
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
