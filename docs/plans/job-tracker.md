# Plan: Job tracker (version 1)

Add, edit and track jobs by hand, with no AI. The form and the API share one job schema, so in version 2 the AI only has to fill in this same form.

Order: backend first (steps 1–3), then the app layout (step 4), then the job pages (steps 5–7).

## Check these choices
- Only the title is required.
- Statuses: Saved, Applied, Interviewing, Offer, Rejected, Closed. A job can move from any status to any other, because people misclick and rejected jobs can reopen.
- A job can have several ways to apply: apply link, email, DM, WhatsApp, phone or other.
- Each job has one next step with a date, such as "Follow up with Priya, 28 Dec".
- Marking a job as applied fills in the date. If it has no next step, it also gets "Follow up" in 5 days. Moving it back to Saved the same day takes both away again.
- Not included: AI, duplicate job warnings (needs more thought), resumes, email or phone reminders, drag-and-drop board, charts, bulk actions, export.

## Step 1: Branch
- [x] You merge `feature/ai-config` into `development`.
- [x] Create `feature/job-tracker` from the updated `development`, and point `CLAUDE.md` to this plan.
- **Done when:** the new branch contains the `ai-config` code, and lint and all existing tests pass.

## Step 2: Tables
- [x] `jobs`: title, company, location, work mode, job type, experience (from and to), salary, skills, deadline, link to the post, source, description, status, applied date, next step and its date, notes.
- [x] `job_apply_methods`: type, the link, email, number or profile, and a note such as "put the job ID in the subject". Many per job.
- [x] `job_people`: name, role (recruiter, hiring manager, referral, other), email, phone, profile link. Many per job.
- [x] `job_status_changes`: old status, new status, time.
- **Done when:** the migration runs on a fresh database, and deleting a job also deletes its rows in the other three tables.

## Step 3: API (`apps/api/src/jobs/`)
- [x] Add, view, edit and delete a job, with its ways to apply and people.
- [x] List jobs with search, filters (including way to apply), sorting and pages.
- [x] Change only the status, so the list can do it in one click. Every change is added to the history.
- [x] Accept only links that start with `http://` or `https://`.
- [x] Take "today" from the browser, because the server may still be on yesterday's date in India. Refuse it if it's more than a day from the server's date (UTC).
- **Done when:** e2e tests pass, including a 404 for another user's job and one history row per status change.

## Step 4: App layout (shadcn/ui only)
- [x] Top navbar: EasyReachOutAI on the left, profile menu on the right with your email, AI settings (moved from the old top nav) and Logout.
- [x] Collapsible left sidebar: Jobs and Add job. It remembers whether it's open, and becomes a slide-out menu on phones.
- [x] Set shared colours and icons for each status, source and way to apply, so every page matches.
- **Done when:** a `browser-test` run passes for the navbar, sidebar and Logout, at desktop and phone width.

## Step 5: Add and edit page
- [x] `/jobs/new` and `/jobs/[id]/edit` share one form, in sections: job, ways to apply, people, tracking.
- [x] Skills are typed in as tags. "Add another" adds a way to apply or a person. The source is detected from the link.
- [x] Saving a new job opens its edit page, until the job page exists (step 7).
- **Done when:** a `browser-test` run can add and edit a job with two ways to apply, and a failed save keeps what you typed.

## Step 6: Jobs list (you can start using it here)
- [x] `/jobs` shows a table: title and company, status, location and work mode, source, ways to apply, next step, date added.
- [x] Status and source are badges, and ways to apply are icons. The status can be changed in the row.
- [x] Follow-ups due come first, then search, filters and sorting. On phones each row becomes a card.
- **Done when:** a `browser-test` run shows filters survive the Back button and the list works at phone width.

## Step 7: Job page and review
- [x] `/jobs/[id]` shows all details, people and status history, with edit and delete.
- [x] After adding or editing a job, go to this page instead of the edit page.
- [x] Each way to apply has a button: open the link or profile, write the email, open the WhatsApp chat, or call.
- [ ] Run `/code-review`, fix what it finds, and open a PR into `development`.
- **Done when:** the job page passes `browser-test`, and the PR is open with lint and all tests passing.
