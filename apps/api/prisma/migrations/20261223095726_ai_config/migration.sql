-- CreateEnum
CREATE TYPE "AiAdapter" AS ENUM ('OPENAI', 'ANTHROPIC', 'GOOGLE', 'OPENAI_COMPATIBLE');

-- CreateEnum
CREATE TYPE "AiModelTier" AS ENUM ('FAST', 'SMART');

-- CreateEnum
CREATE TYPE "AiModelStatus" AS ENUM ('ACTIVE', 'DEPRECATED', 'RETIRED');

-- CreateEnum
CREATE TYPE "AiCredentialOwner" AS ENUM ('PLATFORM', 'USER');

-- CreateEnum
CREATE TYPE "AiCredentialStatus" AS ENUM ('ACTIVE', 'INVALID', 'REVOKED');

-- CreateEnum
CREATE TYPE "AiMode" AS ENUM ('PLATFORM', 'BYOK');

-- CreateEnum
CREATE TYPE "AiPayer" AS ENUM ('PLATFORM', 'USER');

-- CreateEnum
CREATE TYPE "AiRequestStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "AiErrorType" AS ENUM ('AUTH', 'RATE_LIMIT', 'TIMEOUT', 'BAD_REQUEST', 'BAD_OUTPUT', 'PROVIDER_ERROR', 'LIMIT_REACHED', 'UNKNOWN');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "plan_id" TEXT NOT NULL DEFAULT 'free';

-- CreateTable
CREATE TABLE "ai_providers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "adapter" "AiAdapter" NOT NULL,
    "default_base_url" TEXT,
    "platform_enabled" BOOLEAN NOT NULL DEFAULT false,
    "byok_enabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ai_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_models" (
    "id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "api_model_id" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "tier" "AiModelTier" NOT NULL,
    "supports_vision" BOOLEAN NOT NULL DEFAULT false,
    "supports_tools" BOOLEAN NOT NULL DEFAULT false,
    "supports_structured_output" BOOLEAN NOT NULL DEFAULT false,
    "context_window" INTEGER NOT NULL,
    "max_output_tokens" INTEGER NOT NULL,
    "status" "AiModelStatus" NOT NULL DEFAULT 'ACTIVE',
    "replaced_by_id" TEXT,
    "on_platform" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ai_models_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_model_prices" (
    "id" TEXT NOT NULL,
    "model_id" TEXT NOT NULL,
    "input_micro_usd_per_mtok" INTEGER NOT NULL,
    "output_micro_usd_per_mtok" INTEGER NOT NULL,
    "cached_input_micro_usd_per_mtok" INTEGER NOT NULL,
    "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_model_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_credentials" (
    "id" TEXT NOT NULL,
    "owner_type" "AiCredentialOwner" NOT NULL,
    "user_id" TEXT,
    "provider_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "base_url" TEXT,
    "encrypted_key" BYTEA,
    "iv" BYTEA,
    "auth_tag" BYTEA,
    "key_version" INTEGER NOT NULL,
    "last4" TEXT NOT NULL,
    "status" "AiCredentialStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_verified_at" TIMESTAMP(3),
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_ai_settings" (
    "user_id" TEXT NOT NULL,
    "mode" "AiMode" NOT NULL DEFAULT 'PLATFORM',
    "allow_platform_fallback" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "user_ai_settings_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "user_model_choices" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "tier" "AiModelTier" NOT NULL,
    "credential_id" TEXT NOT NULL,
    "model_id" TEXT,
    "custom_model_name" TEXT,

    CONSTRAINT "user_model_choices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plans" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "monthly_ai_budget_micro_usd" BIGINT NOT NULL,
    "ai_requests_per_minute" INTEGER NOT NULL,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usage_periods" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "platform_spent_micro_usd" BIGINT NOT NULL DEFAULT 0,
    "platform_request_count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ai_usage_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_requests" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "credential_id" TEXT,
    "payer" "AiPayer" NOT NULL,
    "provider_id" TEXT NOT NULL,
    "model_id" TEXT,
    "custom_model_name" TEXT,
    "purpose" TEXT NOT NULL,
    "status" "AiRequestStatus" NOT NULL DEFAULT 'PENDING',
    "error_type" "AiErrorType",
    "http_status" INTEGER,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "cached_input_tokens" INTEGER,
    "cost_micro_usd" INTEGER,
    "price_id" TEXT,
    "latency_ms" INTEGER,
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "ai_requests_pkey" PRIMARY KEY ("id")
);

-- Hand-written: users.plan_id defaults to 'free', so the row must exist before
-- the foreign key is added. Budget 0 blocks platform spend until the catalog
-- sync sets the real limits.
INSERT INTO "plans" ("id", "name", "monthly_ai_budget_micro_usd", "ai_requests_per_minute")
VALUES ('free', 'Free', 0, 10);

-- CreateIndex
CREATE UNIQUE INDEX "ai_models_provider_id_api_model_id_key" ON "ai_models"("provider_id", "api_model_id");

-- CreateIndex
CREATE INDEX "ai_model_prices_model_id_effective_from_idx" ON "ai_model_prices"("model_id", "effective_from");

-- CreateIndex
CREATE INDEX "ai_credentials_user_id_idx" ON "ai_credentials"("user_id");

-- CreateIndex
CREATE INDEX "ai_credentials_owner_type_provider_id_status_idx" ON "ai_credentials"("owner_type", "provider_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "user_model_choices_user_id_tier_key" ON "user_model_choices"("user_id", "tier");

-- CreateIndex
CREATE UNIQUE INDEX "ai_usage_periods_user_id_period_key" ON "ai_usage_periods"("user_id", "period");

-- CreateIndex
CREATE INDEX "ai_requests_user_id_started_at_idx" ON "ai_requests"("user_id", "started_at");

-- CreateIndex
CREATE INDEX "ai_requests_payer_started_at_idx" ON "ai_requests"("payer", "started_at");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_models" ADD CONSTRAINT "ai_models_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "ai_providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_models" ADD CONSTRAINT "ai_models_replaced_by_id_fkey" FOREIGN KEY ("replaced_by_id") REFERENCES "ai_models"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_model_prices" ADD CONSTRAINT "ai_model_prices_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ai_models"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_credentials" ADD CONSTRAINT "ai_credentials_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_credentials" ADD CONSTRAINT "ai_credentials_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "ai_providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_ai_settings" ADD CONSTRAINT "user_ai_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_model_choices" ADD CONSTRAINT "user_model_choices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_model_choices" ADD CONSTRAINT "user_model_choices_credential_id_fkey" FOREIGN KEY ("credential_id") REFERENCES "ai_credentials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_model_choices" ADD CONSTRAINT "user_model_choices_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ai_models"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage_periods" ADD CONSTRAINT "ai_usage_periods_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_credential_id_fkey" FOREIGN KEY ("credential_id") REFERENCES "ai_credentials"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "ai_providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ai_models"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_price_id_fkey" FOREIGN KEY ("price_id") REFERENCES "ai_model_prices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Hand-written CHECK constraints (Prisma can't express them)
ALTER TABLE "ai_credentials" ADD CONSTRAINT "ai_credentials_owner_user_check"
    CHECK (("owner_type" = 'USER') = ("user_id" IS NOT NULL));

ALTER TABLE "user_model_choices" ADD CONSTRAINT "user_model_choices_one_model_check"
    CHECK (num_nonnulls("model_id", "custom_model_name") = 1);

-- key_check rows call a list-models endpoint, so they name no model.
ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_one_model_check"
    CHECK (
        num_nonnulls("model_id", "custom_model_name") =
        CASE WHEN "purpose" = 'key_check' THEN 0 ELSE 1 END
    );
