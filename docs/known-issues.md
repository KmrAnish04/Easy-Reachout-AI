# Known issues

Problems to fix later, found by `/code-review` on 27 December 2026 during
job-tracker step 7. Each one was reproduced
and has a GitHub issue with the steps. Tick an issue when its fix is merged.

Suggested order: login, then `pnpm install`, then the rest.

## Login

- [ ] **A brief network or server problem sends you to the login page.**
  - Issue: [#6](https://github.com/KmrAnish04/Easy-Reachout-AI/issues/6)
  - Where: `refreshSession()`'s `catch` in `apps/web/src/lib/axios.ts`.
  - Why: any failed refresh counts as an ended session, even a timeout or a 500.
  - Fix: call `redirectToLogin()` only when the refresh itself answers 401.
    Otherwise reject, so the page can show the error.
- [ ] **Reloading a page while the API is down sends you to the login page.**
  - Issue: [#5](https://github.com/KmrAnish04/Easy-Reachout-AI/issues/5)
  - Where: `checkAuth` in `apps/web/src/contexts/AuthContext.tsx`.
  - Why: it clears the user on every error, and `ProtectedRoute` redirects.
  - Fix: clear the user only on a 401. Show other errors with a "Try again".
- [ ] **A failed Logout says nothing and loses a half-filled form.**
  - Issue: [#7](https://github.com/KmrAnish04/Easy-Reachout-AI/issues/7)
  - Where: `logout` in `apps/web/src/contexts/AuthContext.tsx`.
  - Why: it sets the page-wide `isLoading`, which removes the page, and only
    writes the error to the console.
  - Fix: don't use `isLoading` for logout, and show the error to the user.

## Job form

- [ ] **The Back button leaves a changed form without asking.**
  - Issue: [#8](https://github.com/KmrAnish04/Easy-Reachout-AI/issues/8)
  - Where: `apps/web/src/hooks/use-leave-warning.ts`.
  - Why: Next.js has no simple way to stop Back between its own pages. Links,
    Logout, reload and closing the tab do ask.
  - Fix: maybe keep a draft in the browser instead of asking.

## AI

- [ ] **The fallback to the app's AI doesn't start when your own key stops
      working.**
  - Issue: [#12](https://github.com/KmrAnish04/Easy-Reachout-AI/issues/12)
  - Where: `apps/api/src/ai/gateway/ai-gateway.ts`.
  - Why: a call that fails with `AUTH` leaves the key `ACTIVE`, and the fallback
    is only used for keys that aren't. Only Verify marks a key invalid.
  - Fix: on an `AUTH` failure, mark the key `INVALID`. If fallback is on, choose
    the key again.
- [ ] **A working key with limited permissions can be rejected.**
  - Issue: [#13](https://github.com/KmrAnish04/Easy-Reachout-AI/issues/13)
  - Where: `interpret` in
    `apps/api/src/ai/credentials/key-verifier.service.ts`.
  - Why: the check lists models and treats 403 like 401, but 403 can mean the
    key just isn't allowed to list models.
  - Fix: handle 403 separately, or explain the missing permission. The AI config
    plan says 403 means `INVALID`, so update that too.

## Setup

- [ ] **A fresh `pnpm install` fails on current pnpm (seen on 12.30.1).**
  - Issue: [#10](https://github.com/KmrAnish04/Easy-Reachout-AI/issues/10)
  - Where: `allowBuilds` in `pnpm-workspace.yaml`.
  - Why: four entries still say "set this to true or false".
  - Fix: set `@prisma/client`, `@prisma/engines`, `prisma` and `esbuild` to
    `true`. Remove `argon2` if nothing needs it.
- [ ] **The README's first build fails on a fresh clone.**
  - Issue: [#11](https://github.com/KmrAnish04/Easy-Reachout-AI/issues/11)
  - Where: `README.md`, "Start Development Servers".
  - Why: the API needs `packages/shared/dist`, which no earlier step builds.
  - Fix: use `pnpm build`, which builds the packages in order.
- [ ] **AI settings are empty on a new database.**
  - Issue: [#9](https://github.com/KmrAnish04/Easy-Reachout-AI/issues/9)
  - Where: `README.md` and `apps/api/.env.example`.
  - Why: they don't mention `pnpm --filter api ai:sync-catalog`, which adds the
    providers, the models and the free plan's budget.
  - Fix: add it after the migration step, and to the deploy steps.
