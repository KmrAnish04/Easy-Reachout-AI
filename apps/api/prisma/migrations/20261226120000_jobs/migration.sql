-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('SAVED', 'APPLIED', 'INTERVIEWING', 'OFFER', 'REJECTED', 'CLOSED');

-- CreateEnum
CREATE TYPE "JobWorkMode" AS ENUM ('ONSITE', 'HYBRID', 'REMOTE');

-- CreateEnum
CREATE TYPE "JobType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'FREELANCE');

-- CreateEnum
CREATE TYPE "JobSource" AS ENUM ('LINKEDIN', 'NAUKRI', 'INDEED', 'GLASSDOOR', 'WELLFOUND', 'INSTAHYRE', 'COMPANY_SITE', 'WHATSAPP', 'TELEGRAM', 'REFERRAL', 'OTHER');

-- CreateEnum
CREATE TYPE "JobApplyMethodType" AS ENUM ('LINK', 'EMAIL', 'DM', 'WHATSAPP', 'PHONE', 'OTHER');

-- CreateEnum
CREATE TYPE "JobPersonRole" AS ENUM ('RECRUITER', 'HIRING_MANAGER', 'REFERRAL', 'OTHER');

-- CreateTable
CREATE TABLE "jobs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "company" TEXT,
    "location" TEXT,
    "work_mode" "JobWorkMode",
    "job_type" "JobType",
    "experience_min" INTEGER,
    "experience_max" INTEGER,
    "salary" TEXT,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "deadline" DATE,
    "post_url" TEXT,
    "source" "JobSource",
    "description" TEXT,
    "status" "JobStatus" NOT NULL DEFAULT 'SAVED',
    "applied_date" DATE,
    "next_step" TEXT,
    "next_step_date" DATE,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_apply_methods" (
    "id" TEXT NOT NULL,
    "job_id" TEXT NOT NULL,
    "type" "JobApplyMethodType" NOT NULL,
    "value" TEXT NOT NULL,
    "note" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "job_apply_methods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_people" (
    "id" TEXT NOT NULL,
    "job_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "JobPersonRole" NOT NULL DEFAULT 'OTHER',
    "email" CITEXT,
    "phone" TEXT,
    "profile_url" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "job_people_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_status_changes" (
    "id" TEXT NOT NULL,
    "job_id" TEXT NOT NULL,
    "from_status" "JobStatus",
    "to_status" "JobStatus" NOT NULL,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_status_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "jobs_user_id_created_at_idx" ON "jobs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "jobs_user_id_status_idx" ON "jobs"("user_id", "status");

-- CreateIndex
CREATE INDEX "jobs_user_id_next_step_date_idx" ON "jobs"("user_id", "next_step_date");

-- CreateIndex
CREATE INDEX "job_apply_methods_job_id_idx" ON "job_apply_methods"("job_id");

-- CreateIndex
CREATE INDEX "job_people_job_id_idx" ON "job_people"("job_id");

-- CreateIndex
CREATE INDEX "job_status_changes_job_id_changed_at_idx" ON "job_status_changes"("job_id", "changed_at");

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_apply_methods" ADD CONSTRAINT "job_apply_methods_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_people" ADD CONSTRAINT "job_people_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_status_changes" ADD CONSTRAINT "job_status_changes_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Hand-written CHECK constraints (Prisma can't express them)
-- A comparison with NULL passes, so either end can be left empty.
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_experience_check"
    CHECK ("experience_min" >= 0 AND "experience_max" >= 0 AND "experience_min" <= "experience_max");

ALTER TABLE "jobs" ADD CONSTRAINT "jobs_next_step_check"
    CHECK ("next_step_date" IS NULL OR "next_step" IS NOT NULL);
