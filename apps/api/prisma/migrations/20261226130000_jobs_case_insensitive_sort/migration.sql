-- Sorting by title or company ignores capitals.
-- AlterTable
ALTER TABLE "jobs" ALTER COLUMN "title" SET DATA TYPE CITEXT,
ALTER COLUMN "company" SET DATA TYPE CITEXT;

