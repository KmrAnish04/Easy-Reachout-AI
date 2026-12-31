# EasyReachOut-AI

A job-hunt organizer with AI help. It's a pnpm monorepo:
- `apps/api`: NestJS 11, Prisma 5, PostgreSQL, port 3001.
- `apps/web`: Next.js 15 App Router, shadcn/ui, Tailwind 4, axios, port 3000.
- `packages/shared`: shared Zod schemas and types (`@easy-reachout-ai/shared`).

## Current work
Each feature has a plan in `docs/plans/`. Right now that's `docs/plans/user-profile.md`.
- Do one step per session, and only the step asked for.
- Tick the step's boxes once its "Done when" checks pass.
- If the plan needs to change, say so and edit the plan file. Don't drift from it silently.

## UI
- The frontend is in apps/web and uses shadcn/ui.
- Use the shadcn skill for any UI work.
- Run shadcn commands from apps/web, not the root.

## Commands
- `pnpm db:up` / `pnpm db:down`: start or stop Postgres in Docker.
- `pnpm dev`: run the API and web together.
- `pnpm db:migrate` (Prisma migrate dev) and `pnpm db:studio`.
- `pnpm --filter api test`: API unit tests, `*.spec.ts` next to the source.
- `pnpm --filter api test:e2e`: API e2e tests in `apps/api/test/`.
- `pnpm --filter web test`: web tests, `*.test.ts(x)`.
- `pnpm lint` and `pnpm format`.

## Conventions
- Prisma: cuid ids. Fields are camelCase, mapped to snake_case columns with `@map`, and tables to plural snake_case names with `@@map`. Emails use `@db.Citext`.
- Never edit a migration that's already applied; write a new one. Prisma can't express CHECK constraints, so add them to the migration SQL by hand.
- Env vars are validated with Zod in `apps/api/src/config/env.validation.ts`. Every new var goes there and in `apps/api/.env.example`.
- Request and response shapes shared by the API and web go in `packages/shared` as Zod schemas.
- Protected API routes use `JwtAuthGuard`. Protected pages go in `apps/web/src/app/(protected)/`.
- Prettier: single quotes, trailing commas, 80 columns.

## AI rules (once the AI layer exists)
- `AiGateway` is the only code that calls a model. Every call writes an `ai_requests` row. Prompt and response text is never stored in Postgres.
- API keys are never returned, logged or put in errors. Show only `last4`.
- Model names and prices live in `apps/api/src/ai/catalog/catalog.ts`. Never hard-code them elsewhere.
- Tests use mocked providers, never real keys.

## Don'ts
- Don't edit `.kiro/`, and don't follow it as the plan. It's an old spec from another tool, kept only as background on requirements. `docs/plans/` is the plan.
- Don't commit, push or merge unless asked.
- Don't touch `apps/api/.env` or `apps/web/.env.local`. Ask the user to change them.
