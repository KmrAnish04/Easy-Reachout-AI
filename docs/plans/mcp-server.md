# Plan: MCP server (version 1, for Claude)

Let Claude search, add and update your jobs through `/mcp`, a new module inside `apps/api`. It calls `JobsService`, so the rules match the web app. Built to be deployed: stateless, with all settings in env vars.

One step per session. The job tracker is merged into `development`.

## Check these choices
- **Login:** access tokens with permissions now. OAuth comes later, before other users or ChatGPT.
- **Permissions:** `jobs:read` and `jobs:write`. No delete tool; you delete in the app.
- **Duplicates:** same link means the same job, so Claude gets the saved one back. Same title and company with a different link is only a possible duplicate: nothing is saved until Claude calls again to confirm it's a different job. Adding by hand in the web app doesn't change.
- **Roles:** the list of permissions is built here, in one shared file. User roles (admin, normal) get their own plan and reuse that list. There is no "AI agent" role: a token acts for its user, with fewer permissions.
- **Registration:** stays open for now. Decide again before step 6, when strangers could reach it.
- **SDK:** `@modelcontextprotocol/sdk` 1.x, which supports our Zod 3. Version 2 is stable (I said beta earlier), but it uses Zod 4, so move to it when the project upgrades Zod.
- **Not included:** OAuth, user roles, ChatGPT, delete, resumes, AI calls, bulk import.

## Step 1: Branch and tables
- [x] Pull `development` (the local copy is behind), create `feature/mcp-server` from it, and point `CLAUDE.md` to this plan.
- [x] `access_tokens`: user, name, hash, last 4 characters, permissions, expiry, last used, revoked.
- [x] `mcp_tool_calls`: request id, user, token, tool, calling app, input (shortened), result, error, job, duration, time.
- [x] `users`: timezone. `jobs`: `added_by` (`USER` or `AGENT`, existing jobs are `USER`), and a cleaned-up post link for comparing, also filled in for existing jobs.
- **Done when:** the migration runs on a fresh database and on one with jobs in it, and existing tests pass.

## Step 2: Access tokens (API)
- [x] Create, list and revoke tokens, using the normal login only: a token can't create another token.
- [x] Generate tokens from 32 random bytes with a recognisable prefix. Show each once, store only its hash, never log it, and expire it after 90 days by default.
- [x] Permission names such as `jobs:read` live once in `packages/shared`, so user roles can reuse them later.
- [x] A guard that turns `Authorization: Bearer …` into a user and permissions. Only `/mcp` accepts it, and OAuth can plug in here later.
- **Done when:** e2e tests reject missing, wrong, expired and revoked tokens, and a token doesn't work on `/jobs`.

## Step 3: Access tokens (web)
- [x] Design the page first with the design command, and wait for approval before writing any code. Approved: https://claude.ai/artifact/LSFdbWhbPkm28jQLUo3YWQ
- [x] `/settings/access-tokens`: create with a name, permissions and expiry, copy once, list, revoke. Link it in the profile menu.
- [x] The user types their own name for a token; the form suggests none. The page advises one token per app, so the history shows which one made a call.
- [x] Save the browser's timezone to your account. The API needs it to know "today" when Claude adds a job.
- **Done when:** a `browser-test` run creates, copies and revokes a token, at desktop and phone width.

## Step 4: MCP endpoint, `search_jobs` and `add_job`
- [x] `apps/api/src/mcp/`: controller, server factory, and one file per tool. The user always comes from the token, never from tool input.
- [x] `search_jobs` returns short results in pages. `add_job` marks the job as added by an agent.
- [x] `add_job` checks for duplicates first. It compares links without tracking parts such as `utm_source`, but keeps parts that identify the job, such as Indeed's `jk`. The clean-up exists once, as the Postgres function `clean_post_url()`: compare `jobs.post_url_key` with `clean_post_url(<new link>)`, and don't rewrite it in TypeScript.
- [x] Limit requests to 60 a minute per token, and check the `Origin` header: only `FRONTEND_URL` or none. Refuse batches, which would get around the limit.
- [x] Save every tool call in `mcp_tool_calls`, failed ones too, with the calling app's `User-Agent`. Return the request id in every result, so it can be found in the Claude chat. Leave out tokens, notes, descriptions, next steps, ways to apply and people: only the fields listed in `to-loggable.ts` are saved, so step 5's tools must add theirs. Requests refused by the limit never reach a tool, so they aren't saved. Delete rows after 30 days. Rejected logins go to the server log only.
- **Done when:** e2e tests cover permissions, another user's jobs and adding the same link twice (also at the same moment), and Claude Code adds a real job through `http://localhost:3001/mcp`.

## Step 5: Remaining tools
- [x] `get_job`, `change_status` and `update_job`. Mark which tools only read, so Claude can ask before the others.
- [x] `update_job` can't clear fields or change people and ways to apply: the API replaces those lists whole, so Claude could wipe them by accident.
- [x] Errors tell Claude what to do next, such as "Job not found, use search_jobs".
- [x] Design the badge, filter and activity list first with the design command, and wait for approval before writing their code. Approved: https://claude.ai/artifact/Du5fHiu5GbUPahsaPDJtLS
- [x] Show an "Added by agent" badge and filter in the jobs list.
- [x] Show recent agent activity on `/settings/access-tokens`: time, token, tool, result, error and request id.
- **Done when:** e2e tests pass for every tool, and `browser-test` passes for the badge, filter and activity list.

## Step 6: Put it online and connect Claude
- [x] Limit calls to `/mcp` with a bad token: after 30 in a minute, that IP address has to wait for the minute to end.
- [ ] Add `ngrok-policy.yml`, so a tunnel makes only `/mcp` public.
- [ ] Set `TRUST_PROXY_HOPS` for the chosen host, and decide whether registration stays open.
- [ ] You choose: a tunnel to your PC (quick, works only while it's on) or a deployed API (always on). The code is the same; only env vars and the address change. Claude needs public HTTPS on port 443.
- [ ] Do the Supabase live setup first, so Claude works on your real jobs and they are backed up.
- [ ] Add the connector in Claude with the token as a request header, then try it on web and Desktop. Test the Chrome extension too; I couldn't confirm it supports custom connectors.
- [ ] Run `/code-review` and `/security-review`, fix what they find, and open a PR into `development`.
- **Done when:** Claude web finds and adds a job and revoking the token stops it at once.

## Later
OAuth (also needed for ChatGPT), shared rate limits if the API runs on several servers, and SDK version 2.
