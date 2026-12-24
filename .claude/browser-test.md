# Browser test notes: EasyReachOut-AI

Facts about this project for the `browser-test` skill. If one turns out to be
wrong, trust the running app and the code, and fix this file.

## URLs

| What | URL |
| --- | --- |
| Web app | http://localhost:3000 |
| API | http://localhost:3001 |
| API health (checks the database too) | http://localhost:3001/health gives `{"status":"ok"}` |

Use `localhost`, not `127.0.0.1`: the API accepts only the web origin set in
`FRONTEND_URL`, and the login cookies are `SameSite=Strict`.

## Start

From the project root:

1. `pnpm db:up`: Postgres in Docker on port 5432 (Docker Desktop must run).
2. `pnpm db:migrate`: only when there is a new migration.
3. `pnpm dev`: web, API and shared package together.

Settings are in `apps/api/.env` and `apps/web/.env.local`. Never edit them; ask
the user. The `.env.example` files list what goes in them.

## Pages

| Path | Who | What happens |
| --- | --- | --- |
| `/` | anyone | Sends you to `/jobs` or `/login` |
| `/register` | signed out | Email, password, confirm password; then `/login` |
| `/login` | signed out | Email, password; then `/jobs` |
| `/jobs` | signed in | Greeting with your email, Logout button |

Signed out, each page load logs two `401`s in the console: `GET /auth/me` asks
who you are, then `POST /auth/refresh` tries to renew the session. Neither is a
failure.

The job list and the numbers on `/jobs` are placeholders: nothing adds a job
yet. AI keys (`/ai/credentials`) have API routes but no screen, so test those
with `pnpm --filter api test:e2e`, not the browser.

## Test account (local only)

- Email: `qa@example.test`
- Password: `Local-test-123`

Register it first if login fails. To test registration itself, use a new
address each time, such as `qa+<time>@example.test`. Passwords need at least 8
characters.

Sessions are two httpOnly cookies: access (15 minutes) and refresh (7 days).

Logins are limited to 10 per email every 15 minutes, and registrations to 20 an
hour. Counts are kept in memory, so restarting the API clears them.

## Other checks

- `pnpm --filter web test`, `pnpm --filter api test`, `pnpm lint`
- `pnpm --filter api test:e2e` uses its own database, `easyreachout_test`.
- Browser testing uses the development database, `easyreachout`
  (`pnpm db:studio` to look inside).
