-- CreateEnum
CREATE TYPE "UserLinkType" AS ENUM ('LINKEDIN', 'GITHUB', 'PORTFOLIO', 'LEETCODE', 'OTHER');

-- CreateEnum
CREATE TYPE "UserSkillCategory" AS ENUM ('LANGUAGE', 'FRAMEWORK', 'DATABASE', 'CLOUD', 'TOOL', 'CONCEPT', 'SOFT_SKILL', 'OTHER');

-- CreateEnum
CREATE TYPE "UserSkillLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT');

-- CreateEnum
CREATE TYPE "UserEducationLevel" AS ENUM ('CLASS_10', 'CLASS_12', 'DIPLOMA', 'BACHELORS', 'MASTERS', 'DOCTORATE', 'OTHER');

-- CreateEnum
CREATE TYPE "UserAchievementType" AS ENUM ('AWARD', 'PUBLICATION', 'PATENT', 'TALK', 'OPEN_SOURCE', 'VOLUNTEERING', 'OTHER');

-- CreateEnum
CREATE TYPE "UserLanguageLevel" AS ENUM ('BASIC', 'CONVERSATIONAL', 'PROFESSIONAL', 'FLUENT', 'NATIVE');

-- CreateEnum
CREATE TYPE "UserWorkAuthorizationStatus" AS ENUM ('CITIZEN', 'PERMANENT_RESIDENT', 'VISA', 'NOT_AUTHORIZED');

-- CreateEnum
CREATE TYPE "UserPayPeriod" AS ENUM ('YEAR', 'MONTH', 'DAY', 'HOUR');

-- CreateEnum
CREATE TYPE "UserDemographicField" AS ENUM ('DATE_OF_BIRTH', 'GENDER', 'PRONOUNS', 'ETHNICITY', 'VETERAN', 'DISABILITY', 'ORIENTATION');

-- CreateTable
CREATE TABLE "user_profiles" (
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "legal_first_name" TEXT,
    "legal_last_name" TEXT,
    "preferred_name" TEXT,
    "application_email" CITEXT,
    "phone" TEXT,
    "street" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postal_code" TEXT,
    "country" TEXT,
    "headline" TEXT,
    "summary" TEXT,
    "job_types" "JobType"[] DEFAULT ARRAY[]::"JobType"[],
    "work_modes" "JobWorkMode"[] DEFAULT ARRAY[]::"JobWorkMode"[],
    "cities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "willing_to_relocate" BOOLEAN,
    "max_office_days" INTEGER,
    "max_travel_percent" INTEGER,
    "willing_to_do_shifts" BOOLEAN,
    "willing_to_be_on_call" BOOLEAN,
    "notice_period_days" INTEGER,
    "last_working_day" DATE,
    "earliest_start" DATE,
    "companies_to_avoid" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_over_18" BOOLEAN,
    "over_18_details" TEXT,
    "has_non_compete" BOOLEAN,
    "non_compete_details" TEXT,
    "is_government_official" BOOLEAN,
    "government_details" TEXT,
    "accepts_background_check" BOOLEAN,
    "background_check_details" TEXT,
    "has_driving_licence" BOOLEAN,
    "driving_licence_details" TEXT,
    "has_security_clearance" BOOLEAN,
    "security_clearance_details" TEXT,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "user_private_details" (
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "current_fixed_pay" DECIMAL(14,2),
    "current_variable_pay" DECIMAL(14,2),
    "expected_pay" DECIMAL(14,2),
    "minimum_pay" DECIMAL(14,2),
    "pay_currency" TEXT,
    "pay_period" "UserPayPeriod",
    "date_of_birth" DATE,
    "gender" TEXT,
    "pronouns" TEXT,
    "ethnicity" TEXT,
    "is_veteran" BOOLEAN,
    "has_disability" BOOLEAN,
    "orientation" TEXT,
    "declined_demographics" "UserDemographicField"[] DEFAULT ARRAY[]::"UserDemographicField"[],

    CONSTRAINT "user_private_details_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "user_links" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "UserLinkType" NOT NULL,
    "label" TEXT,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_target_roles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "headline" TEXT,
    "summary" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_target_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_skills" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" CITEXT NOT NULL,
    "category" "UserSkillCategory",
    "level" "UserSkillLevel",
    "years_override" DECIMAL(3,1),
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_experiences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "job_type" "JobType",
    "location" TEXT,
    "work_mode" "JobWorkMode",
    "start_date" DATE,
    "end_date" DATE,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "reason_for_leaving" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_experiences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_projects" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT,
    "links" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "start_date" DATE,
    "end_date" DATE,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_experience_skills" (
    "experience_id" TEXT NOT NULL,
    "skill_id" TEXT NOT NULL,

    CONSTRAINT "user_experience_skills_pkey" PRIMARY KEY ("experience_id","skill_id")
);

-- CreateTable
CREATE TABLE "user_project_skills" (
    "project_id" TEXT NOT NULL,
    "skill_id" TEXT NOT NULL,

    CONSTRAINT "user_project_skills_pkey" PRIMARY KEY ("project_id","skill_id")
);

-- CreateTable
CREATE TABLE "user_highlights" (
    "id" TEXT NOT NULL,
    "experience_id" TEXT,
    "project_id" TEXT,
    "text" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_highlights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_educations" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "level" "UserEducationLevel",
    "school" TEXT NOT NULL,
    "degree" TEXT,
    "field" TEXT,
    "start_date" DATE,
    "end_date" DATE,
    "grade" TEXT,
    "grade_scale" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_educations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_certifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "issuer" TEXT,
    "issued_date" DATE,
    "expiry_date" DATE,
    "credential_id" TEXT,
    "url" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_certifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_achievements" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "UserAchievementType" NOT NULL,
    "title" TEXT NOT NULL,
    "organization" TEXT,
    "date" DATE,
    "url" TEXT,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_languages" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" CITEXT NOT NULL,
    "level" "UserLanguageLevel",
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_languages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_work_authorizations" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "status" "UserWorkAuthorizationStatus",
    "visa_type" TEXT,
    "expiry_date" DATE,
    "needs_sponsorship_now" BOOLEAN,
    "needs_sponsorship_later" BOOLEAN,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_work_authorizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_saved_answers" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_saved_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_references" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "relationship" TEXT,
    "company" TEXT,
    "email" CITEXT,
    "phone" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_references_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_links_user_id_idx" ON "user_links"("user_id");

-- CreateIndex
CREATE INDEX "user_target_roles_user_id_idx" ON "user_target_roles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_skills_user_id_name_key" ON "user_skills"("user_id", "name");

-- CreateIndex
CREATE INDEX "user_experiences_user_id_idx" ON "user_experiences"("user_id");

-- CreateIndex
CREATE INDEX "user_projects_user_id_idx" ON "user_projects"("user_id");

-- CreateIndex
CREATE INDEX "user_experience_skills_skill_id_idx" ON "user_experience_skills"("skill_id");

-- CreateIndex
CREATE INDEX "user_project_skills_skill_id_idx" ON "user_project_skills"("skill_id");

-- CreateIndex
CREATE INDEX "user_highlights_experience_id_idx" ON "user_highlights"("experience_id");

-- CreateIndex
CREATE INDEX "user_highlights_project_id_idx" ON "user_highlights"("project_id");

-- CreateIndex
CREATE INDEX "user_educations_user_id_idx" ON "user_educations"("user_id");

-- CreateIndex
CREATE INDEX "user_certifications_user_id_idx" ON "user_certifications"("user_id");

-- CreateIndex
CREATE INDEX "user_achievements_user_id_idx" ON "user_achievements"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_languages_user_id_name_key" ON "user_languages"("user_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "user_work_authorizations_user_id_country_key" ON "user_work_authorizations"("user_id", "country");

-- CreateIndex
CREATE INDEX "user_saved_answers_user_id_idx" ON "user_saved_answers"("user_id");

-- CreateIndex
CREATE INDEX "user_references_user_id_idx" ON "user_references"("user_id");

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_private_details" ADD CONSTRAINT "user_private_details_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_links" ADD CONSTRAINT "user_links_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_target_roles" ADD CONSTRAINT "user_target_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_skills" ADD CONSTRAINT "user_skills_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_experiences" ADD CONSTRAINT "user_experiences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_projects" ADD CONSTRAINT "user_projects_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_experience_skills" ADD CONSTRAINT "user_experience_skills_experience_id_fkey" FOREIGN KEY ("experience_id") REFERENCES "user_experiences"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_experience_skills" ADD CONSTRAINT "user_experience_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "user_skills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_project_skills" ADD CONSTRAINT "user_project_skills_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "user_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_project_skills" ADD CONSTRAINT "user_project_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "user_skills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_highlights" ADD CONSTRAINT "user_highlights_experience_id_fkey" FOREIGN KEY ("experience_id") REFERENCES "user_experiences"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_highlights" ADD CONSTRAINT "user_highlights_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "user_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_educations" ADD CONSTRAINT "user_educations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_certifications" ADD CONSTRAINT "user_certifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_languages" ADD CONSTRAINT "user_languages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_work_authorizations" ADD CONSTRAINT "user_work_authorizations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_saved_answers" ADD CONSTRAINT "user_saved_answers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_references" ADD CONSTRAINT "user_references_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Hand-written CHECK constraints (Prisma can't express them)
-- A comparison with NULL passes, so either date can be left empty. The two can
-- be equal: a job of one month starts and ends in the same one.
ALTER TABLE "user_experiences" ADD CONSTRAINT "user_experiences_dates_check"
    CHECK ("start_date" <= "end_date");

ALTER TABLE "user_projects" ADD CONSTRAINT "user_projects_dates_check"
    CHECK ("start_date" <= "end_date");

ALTER TABLE "user_educations" ADD CONSTRAINT "user_educations_dates_check"
    CHECK ("start_date" <= "end_date");

ALTER TABLE "user_certifications" ADD CONSTRAINT "user_certifications_dates_check"
    CHECK ("issued_date" <= "expiry_date");

ALTER TABLE "user_experiences" ADD CONSTRAINT "user_experiences_current_check"
    CHECK (NOT "is_current" OR "end_date" IS NULL);

ALTER TABLE "user_projects" ADD CONSTRAINT "user_projects_current_check"
    CHECK (NOT "is_current" OR "end_date" IS NULL);

ALTER TABLE "user_highlights" ADD CONSTRAINT "user_highlights_one_parent_check"
    CHECK (num_nonnulls("experience_id", "project_id") = 1);

-- "Prefer not to say" and an answer can't both be saved.
ALTER TABLE "user_private_details" ADD CONSTRAINT "user_private_details_declined_check"
    CHECK (
        ("date_of_birth" IS NULL OR 'DATE_OF_BIRTH' <> ALL ("declined_demographics"))
        AND ("gender" IS NULL OR 'GENDER' <> ALL ("declined_demographics"))
        AND ("pronouns" IS NULL OR 'PRONOUNS' <> ALL ("declined_demographics"))
        AND ("ethnicity" IS NULL OR 'ETHNICITY' <> ALL ("declined_demographics"))
        AND ("is_veteran" IS NULL OR 'VETERAN' <> ALL ("declined_demographics"))
        AND ("has_disability" IS NULL OR 'DISABILITY' <> ALL ("declined_demographics"))
        AND ("orientation" IS NULL OR 'ORIENTATION' <> ALL ("declined_demographics"))
    );
