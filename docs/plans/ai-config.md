# Plan: AI configuration layer

The foundation every AI feature will run on: the app's own AI keys (platform mode, with per-user limits) and users' own keys (BYOK), a provider and model catalog, encrypted key storage, and one gateway that logs every model call.

**Out of scope for now:** agents, job extraction, queues, Redis, credit ledger and payments.

**How we work:** one step per session. Say "Do step N of docs/plans/ai-config.md". When a step's "Done when" checks pass and you've reviewed the diff, tick its boxes, commit, and `/clear` before the next step.

---

## Decisions

- [x] Providers on the app's own keys at launch: **OpenRouter** and **OpenAI**. Only the active platform key's provider is used.
- [ ] Providers for users' own keys. Default: **OpenAI, Anthropic, Google, OpenRouter, custom OpenAI-compatible endpoint**.
- [x] Free monthly AI budget per user, in USD: **1.00**.
- [ ] When a user's own key fails, fall back to the app's keys. Default: **off**.
- [ ] Where the master encryption key lives. Default: **env var now, cloud KMS at real deployment**.

---

## Step 0: Branch

- [x] Merge `feature/user-auth` into `development`.
- [x] Create `feature/ai-config` from `development`.

**Done when:** you're on `feature/ai-config` and the existing tests pass (`pnpm --filter api test`).

---

## Step 1: Database schema

Add to `apps/api/prisma/schema.prisma`, following the existing style: cuid ids, camelCase fields with `@map` to snake_case, `@@map` to plural table names.

- [x] `AiProvider` → `ai_providers`
  - `id`: a readable slug such as `openai`
  - `name`
  - `adapter`: enum `OPENAI | ANTHROPIC | GOOGLE | OPENAI_COMPATIBLE`, the only list that lives in code
  - `defaultBaseUrl`
  - `platformEnabled`, `byokEnabled`
- [x] `AiModel` → `ai_models`
  - `providerId`
  - `apiModelId`: the name sent to the provider
  - `displayName`
  - `tier`: enum `FAST | SMART`
  - `supportsVision`, `supportsTools`, `supportsStructuredOutput`, `contextWindow`, `maxOutputTokens`
  - `status`: enum `ACTIVE | DEPRECATED | RETIRED`
  - `replacedById`
  - `onPlatform`: offered on the app's keys
  - unique on (`providerId`, `apiModelId`)
- [x] `AiModelPrice` → `ai_model_prices`
  - `modelId`
  - `inputMicroUsdPerMTok`, `outputMicroUsdPerMTok`, `cachedInputMicroUsdPerMTok` (integers)
  - `effectiveFrom`
  - Rows are never updated: a new price is a new row.
- [x] `AiCredential` → `ai_credentials`
  - `ownerType`: enum `PLATFORM | USER`
  - `userId` (nullable)
  - `providerId`, `label`, `baseUrl` (nullable)
  - `encryptedKey`, `iv`, `authTag`, `keyVersion`, `last4`
  - `status`: enum `ACTIVE | INVALID | REVOKED`
  - `lastVerifiedAt`, `lastError`, timestamps
- [x] `UserAiSettings` → `user_ai_settings`
  - `userId` as the primary key
  - `mode`: enum `PLATFORM | BYOK`, default `PLATFORM`
  - `allowPlatformFallback`, default false
- [x] `UserModelChoice` → `user_model_choices`
  - `userId`, `tier`, `credentialId`
  - `modelId` (nullable, from the catalog) or `customModelName` (nullable, for custom endpoints)
  - unique on (`userId`, `tier`)
- [x] `Plan` → `plans`
  - `id`: a slug such as `free`
  - `name`, `monthlyAiBudgetMicroUsd`, `aiRequestsPerMinute`
- [x] Add `User.planId`, default `free`. The migration inserts the `free` plan row (budget 0, 10 requests per minute) so the foreign key holds; step 2's seed sets the real limits.
- [x] `AiUsagePeriod` → `ai_usage_periods`
  - `userId`, `period` (`YYYY-MM`)
  - `platformSpentMicroUsd`, `platformRequestCount`
  - unique on (`userId`, `period`)
- [x] `AiRequest` → `ai_requests`
  - `userId`, `credentialId`
  - `payer`: `PLATFORM | USER`
  - `providerId`, `modelId` or `customModelName`
  - `purpose`: a string such as `key_check` or `debug_ping`, agent names later
  - `status`: enum `PENDING | SUCCEEDED | FAILED`
  - `errorType`: enum `AUTH | RATE_LIMIT | TIMEOUT | BAD_REQUEST | BAD_OUTPUT | PROVIDER_ERROR | LIMIT_REACHED | UNKNOWN`
  - `httpStatus`
  - `inputTokens`, `outputTokens`, `cachedInputTokens` (nullable)
  - `costMicroUsd` (nullable), `priceId`
  - `latencyMs`, `attempt`, `startedAt`, `finishedAt`
  - indexes on (`userId`, `startedAt`) and (`payer`, `startedAt`)
  - No prompt or response text.
- [x] One migration: `pnpm db:migrate --name ai_config`. Add raw SQL CHECKs to it by hand:
  - `owner_type = 'USER'` requires `user_id` to be set, and `PLATFORM` requires it to be empty.
  - Exactly one of `model_id` and `custom_model_name` is set (in `user_model_choices` and `ai_requests`). Exception: `key_check` rows in `ai_requests` call no model, so both are empty.

**Done when:** the migration applies to a fresh database, `prisma generate` works, and the CHECKs reject bad rows (test them in `pnpm db:studio` or psql).

---

## Step 2: Catalog and sync

- [x] `apps/api/src/ai/catalog/catalog.ts` lists providers, models and current prices. It's typed, with prices copied from each provider's pricing page.
- [x] `apps/api/src/ai/catalog/sync-catalog.ts`:
  - It upserts providers and models.
  - When a price changed, it inserts a new price row.
  - It never deletes. A model missing from the file is reported, not removed.
- [x] Add a `pnpm --filter api ai:sync-catalog` script, and seed the `free` plan.
- [x] `AiCatalogService` loads the catalog into memory and has a refresh method.

**Done when:** running sync twice gives the same rows, and changing one price in the file adds exactly one price row.

---

## Step 3: KeyVault

- [x] `apps/api/src/ai/crypto/key-vault.service.ts` does AES-256-GCM, with a random 12-byte IV and an auth tag per key.
- [x] Env `AI_KEY_ENC_KEYS=1:<base64 32 bytes>[,2:<…>]`, and `AI_KEY_ENC_ACTIVE_VERSION`, both added to `env.validation.ts` and `.env.example`.
  - Encryption uses the active version.
  - Decryption uses the version stored on the row.
- [x] `apps/api/src/ai/crypto/scrub.ts` masks key-looking strings in logs and errors.

**Done when:** unit tests cover:
- encrypt then decrypt returns the original key
- a changed tag fails
- an old version still decrypts
- a missing or short master key fails at startup
- the scrubber masks OpenAI, Anthropic and Google key formats

---

## Step 4: User keys API

- [x] `AiCredentialsService` and controller, all behind `JwtAuthGuard`:
  - `GET /ai/credentials`: the user's keys, with `last4` and status, never the key
    - Removed (REVOKED) keys are left out.
  - `POST /ai/credentials`: provider, key, label, and base URL for custom endpoints. It verifies the key first and only saves a working key.
    - Known gap: a custom endpoint with a public model list (such as OpenRouter) accepts any key.
  - `POST /ai/credentials/:id/verify`
  - `DELETE /ai/credentials/:id`: sets REVOKED and clears the encrypted key
- [x] Verification is a plain HTTP call to each provider's list-models endpoint, with a 10-second timeout.
  - 401 or 403 means INVALID.
  - Google answers a bad key with 400 `API_KEY_INVALID`, which also means INVALID.
  - 429, 5xx and other statuses are treated like a network error.
  - A network error leaves the status unchanged and returns an error.
  - Every check also writes an `ai_requests` row with purpose `key_check`.
- [x] Custom base URL safety:
  - https only
  - resolve DNS and reject private, loopback, link-local and metadata IPs
  - no redirects
- [x] Add `@nestjs/throttler`: 10 add or verify calls per user per hour.
- [x] Zod request and response schemas in `packages/shared`.

**Done when:**
- With curl, a real key is saved as ACTIVE and shows only `last4`.
- A fake key returns 400 and is not saved.
- `https://localhost` and `https://169.254.169.254` are rejected.
- E2E tests pass against a mocked provider.

---

## Step 5: Script for the app's own keys

- [x] `pnpm --filter api ai:platform-key set <provider> [--activate] [--label <name>]` asks for the key on stdin, so it never appears in shell history. It verifies the key, encrypts it, and stores it with `ownerType=PLATFORM`.
- [x] Also `activate <id>`, `list`, and `revoke <id>`.
- [x] Several platform keys can be stored, with at most one active for the whole app (`ai_credentials.is_active`, enforced by a unique index).
  - Adding a key doesn't activate it unless `--activate` is given.
  - There is no deactivate: activating another key is the only switch.
  - The active key can't be revoked.
- [ ] Optional: `ai:rotate-master-key` re-encrypts every key with the active version.

**Done when:** your OpenAI (or chosen) key is stored as PLATFORM, ACTIVE and active, and `list` shows only `last4`.

---

## Step 5b: Repositories

Added 2026-12-25, before steps 6–8 add more services on the same tables. Controllers handle the request, services hold the rules, and only repositories talk to the database.

- [x] `UsersRepository`, `AiCredentialsRepository`, `AiRequestsRepository` and `AiCatalogRepository`, plus `HealthRepository` for `GET /health`.
  - Methods are named for what they're for (`findForUser(userId, id)`), with no generic base class.
  - Writes that belong together happen in one repository call, so they succeed or fail together.
  - Repositories never throw HTTP errors.
- [x] ESLint blocks `PrismaService` and `PrismaClient` outside `*.repository.ts`. Exceptions: `src/prisma/`, tests, and the `sync-catalog.ts` script.
- [x] Registering the same email twice at once returns 409, not 500.
- [x] Saving a key and linking its `key_check` row is one write.

**Done when:** lint passes with the new rule, the unit and e2e tests pass, and the API behaves as before apart from the two fixes above.

---

## Step 5c: Login security

Added 2026-12-25. Not part of the AI layer, but its keys are only as safe as the login in front of them.

- [x] `sessions` table, one row per login. Both tokens carry the session id, and every signed-in request checks it.
- [x] Logout deletes the session, so copied tokens stop working at once. Other devices stay signed in.
- [x] Attempt limits, kept in memory like the key-check limit:
  - login: 10 per 15 minutes per IP address and email, and 50 per 15 minutes per IP address
  - register: 20 per hour per IP address
- [x] `TRUST_PROXY_HOPS` says how many proxies sit in front of the API. **Set it when deploying**, or all users share one limit.
- [x] Login takes as long for an unknown email as for a known one.

**Done when:** e2e tests show that tokens fail after logout and that each limit returns 429, and login times match for known and unknown emails.

---

## Step 5d: Cleanup

Added 2026-12-25.

- [x] The running API reloads the catalog every 5 minutes, so a sync or a price's start date needs no restart. If a reload fails, it keeps the old copy.
- [x] Unit tests can't reach a database. Tests that need one are e2e tests, which have their own.
- [x] Register and login use Zod schemas from `packages/shared`, in the API and on the web pages. `class-validator` is gone.
- [x] `pnpm lint` in the API also checks types, including the e2e tests, which Jest runs without checking.

**Done when:** all tests pass, and the unit tests pass without a database.

---

## Step 6: Settings and resolver

- [x] `GET /ai/settings` returns the mode, fallback flag and model choice per tier.
- [x] `PUT /ai/settings` validates:
  - the credential belongs to the user and is ACTIVE
  - the model belongs to that credential's provider and isn't RETIRED
  - Only choices that changed are checked, so a user whose key stopped working can still switch modes.
  - A typed model name is only for custom endpoints.
  - A choice whose key was removed counts as no choice.
- [x] `AiResolver.resolve(userId, { tier, needs })` returns `{ credential, provider, model, payer }`, or one of these errors:
  - `NO_KEY`
  - `KEY_INVALID`
  - `NO_MODEL_FOR_TIER`
  - `MODEL_RETIRED` (uses `replacedById` when there is one)
  - `CAPABILITY_MISSING`
  - `PLATFORM_DISABLED`
  - The fallback only covers `NO_KEY` and `KEY_INVALID`. If the app's keys can't be used either, the user gets the error about their own key.
  - A custom endpoint's model passes the capability check, because nobody knows what it can do.
- [x] Platform mode: the app picks the default model per tier from the catalog (`onPlatform`) and uses the active platform key. That key's provider is the app's provider. No active key, or an INVALID one, is an error (`PLATFORM_DISABLED`).

**Done when:** resolver unit tests cover every combination of mode and key state, with and without fallback, including a retired model and a missing capability.

---

## Step 7: Gateway and LangChain adapters

- [x] Install current `@langchain/core`, `@langchain/openai`, `@langchain/anthropic` and `@langchain/google-genai`.
  - `@langchain/openai` needs Node 22, so the repo now requires Node 22.12+.
- [x] `apps/api/src/ai/adapters/` has one file per adapter. Each takes a decrypted key, model and base URL, and returns a configured chat model.
  - Custom base URLs need the same guard at call time as in step 4 (`credentials/safe-url.ts`): public addresses only, checked at connect, and no redirects.
  - `ChatOpenAI` also serves custom endpoints through `configuration.baseURL`.
  - `ChatAnthropic`
  - `ChatGoogleGenerativeAI`
  - LangChain's own retries are off. The gateway owns retries.
  - Google's SDK can't use the guard. Its URL only ever comes from the catalog.
- [x] `AiGateway.invoke({ userId, purpose, tier, needs, messages, schema? })`:
  1. Resolve the credential and model.
  2. Check limits (added in step 8).
  3. Insert an `ai_requests` row with status PENDING.
  4. Call the model, using `withStructuredOutput(schema)` when a schema is given, with a 60-second timeout.
  5. In `finally`, record status, tokens (from `usage_metadata`), cost (from the price in effect), latency, `errorType` and `httpStatus`.
  6. Retry up to 2 times on rate-limit or timeout errors, with backoff. Each attempt gets its own row.
  - Output is capped at 16,000 tokens for catalog models, or `maxOutputTokens` per call. OpenRouter wants credit for the whole limit up front.
  - A rejected key (401) is only logged. Its status changes when the user verifies it.
- [x] Cost math in one pure function, using integer math and rounding up.
  - `ai_model_prices` holds one rate per model, but GPT-6 (over 272K input tokens) and Claude Haiku 5.5 (over 100K) charge more for long prompts. Decided: use the stored rate for now, so those calls are under-counted. Prices will be revised in the catalog later.
- [x] Dev-only `POST /ai/debug/ping` sends "Reply with: ok" through the gateway.
- [x] A reaper marks PENDING rows older than 10 minutes as FAILED with `UNKNOWN`. It runs on a timer for now.

Checked live on 2026-12-25: the app's OpenRouter key (FAST and SMART), and a user's own Gemini key (FAST).

**Done when:**
- A ping in each mode returns "ok" and writes one SUCCEEDED row with tokens and cost.
- A revoked key writes a FAILED `AUTH` row.
- Cost function unit tests pass.

---

## Step 8: Limits

- [x] Before a platform-paid call, block if this month's `platformSpentMicroUsd` has reached the plan budget (`LIMIT_REACHED`, HTTP 402).
- [x] After a platform-paid call, atomically increment `ai_usage_periods` with the actual cost.
  - Some failed attempts have no token counts, so no cost: timeouts, and structured output that is cut off or isn't JSON. Decided 2026-12-25: these are not charged, so neither the budget nor the daily cap sees them. They can be counted in `ai_requests` (FAILED, `TIMEOUT` or `BAD_OUTPUT`, no cost).
  - Months and days are in UTC. A call counts towards the month it started in.
  - Overshoot is limited to the calls already running. Accepted for now; credit reservations come with paid plans.
- [x] Global daily cap from env `PLATFORM_AI_DAILY_CAP_USD` (default 5), checked against today's platform spend (cached for 60 seconds).
- [x] Env `PLATFORM_AI_ENABLED=false` blocks all platform-paid calls.
  - The cap and this switch give `PLATFORM_DISABLED` (HTTP 503), not `LIMIT_REACHED`: the user did nothing wrong. The resolver checks them, so the fallback rule in step 6 holds. A user who fell back to the app's keys and is over budget gets `LIMIT_REACHED`.
- [x] `GET /ai/usage` returns this month's spend, budget and request count.
- [ ] Set a spend limit and alerts in each provider's console for your platform keys.

**Done when:** e2e tests show that a user over budget gets 402, BYOK users aren't affected, and the kill switch works.

---

## Step 9: Settings page (`apps/web`)

- [x] `GET /ai/catalog` lists the providers users can add keys for, with their models and capabilities. Added 2026-12-25: the picker needs it, and nothing served it yet.
- [x] `/settings/ai` in the `(protected)` route group, using shadcn components.
- [x] Mode switch (the app's AI or your own key), and the fallback toggle.
  - The mode, fallback and models are saved together with one button. Key changes apply at once.
- [x] Key list:
  - add a key (provider, key, label, base URL for custom endpoints)
  - verify and remove
  - status badges
  - only `last4` shown
- [x] Model picker per tier, filtered by the chosen key's provider, with capabilities shown.
  - Any of the provider's models can be picked for either tier. It starts on the one meant for that tier.
- [x] Usage bar for platform mode: spent vs budget this month.
  - It also shows when the fallback is on, because that uses the budget too.
- [x] Add a link to settings in the protected layout's navigation.
  - The layout had no navigation, so this adds one: Jobs and AI settings.

Checked in a browser on 2026-12-25, with the providers' answers mocked. Not yet tried there with a real key.

**Done when:** you can add a key, switch modes, pick models, and see the usage change after a debug ping. Component tests for the form pass.

---

## Step 10: Docs and review

- [ ] `docs/ai-config.md` covers how to:
  - add a provider or model, and change a price
  - add or rotate the app's keys
  - rotate the master key
  - read `ai_requests`
- [ ] Run `/code-review` on the branch and fix its findings.
- [ ] Open a PR from `feature/ai-config` to `main`.

**Done when:** the PR is open with all tests passing.
