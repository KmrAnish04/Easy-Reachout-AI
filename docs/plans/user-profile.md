# Plan: User profile (version 1)

One master profile per user, holding everything they know and everything a job application asks. Later agents read it to score a job, write a resume or fill in a form. Each one reads only the sections it needs.

One step per session. Order: tables and API (steps 1–4), web pages (steps 5–7), Claude's access (step 8), resume import (step 9).

## What real forms ask
On 31 December 2026 I read 256 public application forms from 43 companies on Greenhouse, many of them for jobs in India. The groups are matched by keyword, so the counts are approximate. Naukri, Workday and campus forms weren't checked.

| Asked about | Companies (of 43) |
| --- | --- |
| Name, email, phone, resume | 43 |
| Location | 42 |
| LinkedIn | 41 |
| Right to work in the job's country | 33 |
| Visa sponsorship | 29 |
| Gender / race / veteran status | 32 / 31 / 28 |
| Worked at this company before | 22 |
| Notice period or start date | 18 |
| Current employer or job title | 15 |
| Years of experience, in total or with one skill | 13 |
| Current or expected pay | 13 |
| Relocation | 12 |

Every company also has questions of its own, so no fixed list of fields can cover them all. Saved answers (below) cover the rest.

## Check these choices
- **Everything is optional.** An empty field means "not answered", which is different from "no". Agents are told what is missing, and must ask instead of guessing.
- **Not a strict subset check.** Few people meet every line of a job post, so "all requirements must be in the profile" would reject good jobs. The profile stores proof for each skill, so the scoring agent can weigh must-haves, nice-to-haves and gaps.
- **Skills link to proof.** A skill is linked to the jobs and projects where it was used. This gives the scorer evidence, and keeps invented experience out of resumes.
- **Years are calculated, not typed.** Total years and years per skill come from the job dates, so they don't go out of date. Overlapping jobs count once, and internships are counted separately. The user can override the years for a skill.
- **Several target roles.** Backend, DevOps and AI engineer can each have their own headline and summary, all using the same experience.
- **Tables, not one big JSON field.** One row for single facts and one table per list, so each section can be read, checked and changed alone.
- **Table names start with `user_`,** such as `user_skills`. Two AI settings tables, `user_ai_settings` and `user_model_choices`, already start with it too. Keep `user_target_roles` in full: `user_roles` would sound like admin and normal users, which are planned.
- **Private data is kept apart.** Pay, demographics and references need their own permission. Agents that score jobs or write resumes never get them.
- **Never stored:** Aadhaar, PAN, passport or bank numbers, and passwords for job sites. They belong after an offer, or in a password manager.
- **Consent stays with the user.** An agent never accepts privacy notices or legal declarations on the strength of the profile alone.
- **Not included:** scoring, resume writing, auto-apply, resume file storage, agents editing the profile.

## Sections
The names below live once in `packages/shared`. The API, the web pages and the agent tools all use that list.

| Section | What it holds | Score | Resume | Apply |
| --- | --- | --- | --- | --- |
| `contact` | Legal first and last name, preferred name, application email, phone, address (street, city, state, postal code, country) | | yes | yes |
| `links` | LinkedIn, GitHub, portfolio, LeetCode, other | | yes | yes |
| `summary` | General headline and summary; calculated total years and current job | yes | yes | yes |
| `target_roles` | Role, priority, its own headline and summary | yes | yes | |
| `skills` | Name, category, level, calculated years, last used, where it was used | yes | yes | yes |
| `experience` | Company, title, job type, location, work mode, dates, description, reason for leaving, skills, highlights | yes | yes | yes |
| `projects` | Name, role, links, dates, description, skills, highlights | yes | yes | |
| `education` | Level (including 10th and 12th), school, degree, field, dates or expected graduation, grade and its scale | yes | yes | yes |
| `certifications` | Name, issuer, issued, expires, ID, link | yes | yes | yes |
| `achievements` | Awards, publications, patents, talks, open source, volunteering | yes | yes | |
| `languages` | Language and level | yes | yes | yes |
| `preferences` | Job types, work modes, cities, relocation, office days, travel, shifts, on-call, notice period, last working day, earliest start, companies to avoid | yes | | yes |
| `work_authorization` | Per country: status, visa type, expiry, sponsorship needed now or later | yes | | yes |
| `screening` | Over 18, non-compete, government official, background check, driving licence, security clearance; each with details | | | yes |
| `saved_answers` | Question and answer, such as "Why are you leaving?" | | | yes |
| `pay` (private) | Current pay (fixed and variable), expected and minimum pay, currency, period | | | yes |
| `demographics` (private) | Date of birth, gender, pronouns, ethnicity, veteran status, disability, orientation; each can be "prefer not to say" | | | yes |
| `references` (private) | Name, relationship, company, email, phone | | | yes |

- **Highlights** are single achievements under a job or project, such as "Cut API response time from 800 ms to 120 ms". The resume writer picks the ones that fit the job.
- **Not in the profile, because it comes from elsewhere:** "How did you hear about us?" (the job's source), "Have you worked here before?" (experience), "Why this company?" and cover letters (written per job).

## How agents read it
- **Overview first.** A small answer: each section's name, number of entries, and what's missing. No personal details.
- **Then chosen sections,** such as `["skills", "experience"]`. `experience` and `projects` can be limited to certain skills, so a DevOps job doesn't load every frontend project.
- **One reader.** `ProfileReader` does both, for the web app, `/mcp` and later agents. There is no "give me everything" call for agents.

## Step 1: Branch and tables
- [x] Pull `development`, create `feature/user-profile` from it, and point `CLAUDE.md` to this plan.
- [x] One row per user: `user_profiles` (`contact`, `summary`, `preferences`, `screening`) and `user_private_details` (`pay`, `demographics`).
- [x] Many rows per user: `user_links`, `user_target_roles`, `user_skills`, `user_experiences`, `user_projects`, `user_highlights`, `user_educations`, `user_certifications`, `user_achievements`, `user_languages`, `user_work_authorizations`, `user_saved_answers`, `user_references`.
- [x] Links between them: `user_experience_skills` and `user_project_skills`.
- [x] Prisma models use the same names: `UserSkill`, `UserExperience` and so on.
- [x] CHECK constraints: start before end, and a highlight belongs to exactly one job or project. Skill names are unique per user, ignoring capitals. So are languages, and there is one work authorization per country.
- [x] Added while building: `is_current` on jobs and projects, because an empty end date only means "not answered". A current one can't have an end date.
- [x] Added while building: `declined_demographics` lists the fields answered with "prefer not to say", so it also works for date of birth. A declined field can't have a value.
- **Done when:** the migration runs on a fresh database and on one with users in it, deleting a user deletes the whole profile, and existing tests pass.

## Step 2: API for single facts
- [x] Section names and schemas in `packages/shared`. Move the text, link, phone and date checks out of `jobs.ts` into a shared file first, so both use the same ones.
- [x] `apps/api/src/profile/`: read and change `contact`, `summary`, `preferences`, `screening`, `pay` and `demographics`, each on its own. A field that isn't sent stays as it is; null clears it.
- [x] Added while building: an answer and "prefer not to say" replace each other, so the last one sent wins. Clearing a field also takes back "prefer not to say". Sending both for one field is refused.
- **Done when:** e2e tests pass, including a user with no profile yet and "not answered" staying different from "no".

## Step 3: API for lists
- [x] Add, edit, delete and reorder entries in every list section, one entry at a time. Lists are never replaced whole, so links to skills survive.
- [x] Refuse a skill, job or project that belongs to another user.
- [x] Added while building: a new entry goes at the end, and reordering moves one entry to a position. Highlights work the same way, under their own job or project.
- [x] Added while building: where a skill was used can be changed from the skill, or from the job or project. An edit that doesn't mention it leaves it alone.
- [x] Added while building: a skill, language or country that is already there gives a 409. An end date on a current job or project is refused, not removed.
- **Done when:** e2e tests pass for every list, including another user's entries giving a 404.

## Step 4: `ProfileReader`
- [x] Calculate total years and years per skill, with unit tests for overlapping jobs, gaps, a current job and internships.
- [x] The overview, chosen sections, and the skill filter.
- [x] Private sections are returned only when the caller is allowed them. Otherwise the answer says so, instead of looking empty.
- [x] Added while building: `GET /profile` (overview) and `GET /profile/sections?sections=…&skills=…`, so the web app uses the same reader. Users see their own private sections.
- [x] Added while building: a job with a missing date isn't counted, and its id is returned, so the years are never guessed. Years are null when nothing is known, and 0 for someone with only internships.
- [x] Added while building: "last used" also looks at projects, but years come only from jobs. A job whose last day is still ahead, as in a notice period, is a current job. There can be more than one.
- [x] Added while building: the skill filter names skills that aren't in the profile, so "no such skill" isn't read as "no experience".
- [x] Added while building: in the overview, "prefer not to say" counts as answered, and the details of a screening answer are never "missing".
- **Done when:** tests show that only the requested sections are loaded from the database.

## Step 5: Design
- [x] Design the profile pages with the design command, at desktop and phone width, and wait for approval. Approved: https://claude.ai/artifact/53aMtm5x4bd3W4SJJfQuSD
- **Done when:** you approve the design, and its link is added here.

## Step 6: Web, the career sections
- [x] `/profile`, linked in the sidebar: an overview showing what's filled in and what's missing.
- [x] Pages for summary, target roles, skills, experience, projects, education, certifications, achievements and languages. Each section saves on its own.
- **Done when:** a `browser-test` run adds a job with skills and highlights, and the skill shows the right years.

## Step 7: Web, the application sections
- [x] Link these sections from the overview and the section menu. Step 6 lists them on the overview without links: give each one a `slug` in `components/profile/sections.ts`.
- [x] The "Start here" card for new users, as designed. It moved here from step 6 because everything it links to is built in this step.
- [x] Pages for contact, links, preferences, work authorization, screening, saved answers, pay, demographics and references.
- [x] Private sections explain who can read them. Demographics start empty and are never required.
- [x] Yes/no questions have three states: yes, no, not answered.
- [x] Added while building: "Start here" lists only what is still missing, and goes away once its four items are done. It counts any link, because the overview doesn't say which kind it is.
- [x] Added while building: amounts can have commas, as in 22,00,000. Countries and currencies are chosen from full lists.
- **Done when:** a `browser-test` run passes for each page, at desktop and phone width.

## Step 8: Let Claude read it
- [ ] Permissions `profile:read` and `profile:private:read`. Existing tokens get neither.
- [ ] MCP tools `get_profile_overview` and `get_profile_sections`, both read-only.
- [ ] `mcp_tool_calls` saves the section names asked for, never what was in them.
- **Done when:** e2e tests cover both permissions, and Claude Code compares a saved job with the profile without loading the private sections.

## Step 9: Import from a resume
- [ ] Paste resume text, and `AiGateway` turns it into draft entries. The text isn't stored.
- [ ] Nothing is saved until the user has checked it. Entries that may already exist are pointed out.
- [ ] Run `/code-review` and `/security-review`, fix what they find, and open a PR into `development`.
- **Done when:** a resume fills the career sections in a `browser-test` run, tests use a mocked provider, and the PR is open with everything passing.

## Later
- **Scoring agent:** also needs a job's requirements split into must-have and nice-to-have. Today a job only has a skills list and a description.
- **Resume writer:** saves the file it sent with the job. File storage gets decided there.
- **Auto-apply:** a question it can't answer goes to the user, and the answer is added to saved answers, so the profile improves with each application.
- Agents suggesting profile changes, PDF upload, and pay in more than one currency.
