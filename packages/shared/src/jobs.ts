import { z } from 'zod';

export const jobStatusSchema = z.enum([
  'SAVED',
  'APPLIED',
  'INTERVIEWING',
  'OFFER',
  'REJECTED',
  'CLOSED',
]);
export type JobStatus = z.infer<typeof jobStatusSchema>;

export const jobWorkModeSchema = z.enum(['ONSITE', 'HYBRID', 'REMOTE']);
export type JobWorkMode = z.infer<typeof jobWorkModeSchema>;

export const jobTypeSchema = z.enum([
  'FULL_TIME',
  'PART_TIME',
  'CONTRACT',
  'INTERNSHIP',
  'FREELANCE',
]);
export type JobType = z.infer<typeof jobTypeSchema>;

export const jobSourceSchema = z.enum([
  'LINKEDIN',
  'NAUKRI',
  'INDEED',
  'GLASSDOOR',
  'WELLFOUND',
  'INSTAHYRE',
  'COMPANY_SITE',
  'WHATSAPP',
  'TELEGRAM',
  'REFERRAL',
  'OTHER',
]);
export type JobSource = z.infer<typeof jobSourceSchema>;

export const jobApplyMethodTypeSchema = z.enum([
  'LINK',
  'EMAIL',
  'DM',
  'WHATSAPP',
  'PHONE',
  'OTHER',
]);
export type JobApplyMethodType = z.infer<typeof jobApplyMethodTypeSchema>;

export const jobPersonRoleSchema = z.enum([
  'RECRUITER',
  'HIRING_MANAGER',
  'REFERRAL',
  'OTHER',
]);
export type JobPersonRole = z.infer<typeof jobPersonRoleSchema>;

/** Who added a job: the user in the app, or an AI agent through /mcp. */
export const jobAddedBySchema = z.enum(['USER', 'AGENT']);
export type JobAddedBy = z.infer<typeof jobAddedBySchema>;

const LINK_MESSAGE = 'Enter a full link starting with http:// or https://';
const PHONE_MESSAGE = 'Enter a valid phone number';

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters`)
    // Postgres can't store this character.
    .refine((value) => !value.includes('\0'), 'Has an invalid character');

const requiredText = (max: number, message: string) =>
  text(max).refine((value) => value !== '', message);

/** Lets a form send an empty input: '' and a missing field become null. */
const optional = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (value) =>
      value === undefined || (typeof value === 'string' && !value.trim())
        ? null
        : value,
    schema.nullable(),
  ) as z.ZodEffects<
    z.ZodNullable<T>,
    z.output<T> | null,
    z.input<T> | null | undefined
  >;

// Other schemes, such as javascript:, would run code when the link is clicked.
const isHttpLink = (value: string) =>
  /^https?:\/\//i.test(value) && z.string().url().safeParse(value).success;

const isPhone = (value: string) =>
  /^\+?[\d\s().-]+$/.test(value) && value.replace(/\D/g, '').length >= 6;

const httpLink = text(2000).refine(isHttpLink, LINK_MESSAGE);
const email = text(254).pipe(z.string().email('Invalid email format'));
const phone = text(40).refine(isPhone, PHONE_MESSAGE);

/** A calendar day with no time or time zone, as YYYY-MM-DD. */
export const dateOnlySchema = z.string().refine((value) => {
  if (!/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  // Catches days that don't exist, such as 30 February.
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}, 'Enter a valid date (YYYY-MM-DD)');

/** What is wrong with this way to apply, or null if it's fine. */
function applyValueError(
  type: JobApplyMethodType,
  value: string,
): string | null {
  switch (type) {
    case 'LINK':
      return isHttpLink(value) ? null : LINK_MESSAGE;
    case 'EMAIL':
      return z.string().email().safeParse(value).success
        ? null
        : 'Invalid email format';
    case 'DM':
      // A profile link, or a plain name such as @priya.
      return isHttpLink(value) || !/[:/]/.test(value) ? null : LINK_MESSAGE;
    case 'WHATSAPP':
      return isHttpLink(value) || isPhone(value)
        ? null
        : 'Enter a phone number or a link starting with https://';
    case 'PHONE':
      return isPhone(value) ? null : PHONE_MESSAGE;
    case 'OTHER':
      return null;
  }
}

export const jobApplyMethodSchema = z
  .object({
    type: jobApplyMethodTypeSchema,
    /** The link, email, number or profile. */
    value: requiredText(2000, 'Enter how to apply'),
    note: optional(text(500)),
  })
  .strict()
  .superRefine(({ type, value }, ctx) => {
    const message = applyValueError(type, value);
    if (message) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['value'], message });
    }
  });

export const jobPersonSchema = z
  .object({
    name: requiredText(200, 'Enter a name'),
    role: jobPersonRoleSchema.default('OTHER'),
    email: optional(email),
    phone: optional(phone),
    profileUrl: optional(httpLink),
  })
  .strict();

const experienceYears = z
  .number({ invalid_type_error: 'Use whole years' })
  .int('Use whole years')
  .min(0, 'Use 0 or more')
  .max(60, 'Use 60 or less');

/** Drops repeats, ignoring capitals, and keeps the first spelling. */
const uniqueSkills = (skills: string[]) => {
  const seen = new Set<string>();
  return skills.filter((skill) => {
    const key = skill.toLowerCase();
    return seen.has(key) ? false : seen.add(key);
  });
};

const jobFields = z
  .object({
    title: requiredText(200, 'Enter a job title'),
    company: optional(text(200)),
    location: optional(text(200)),
    workMode: optional(jobWorkModeSchema),
    jobType: optional(jobTypeSchema),
    experienceMin: optional(experienceYears),
    experienceMax: optional(experienceYears),
    salary: optional(text(100)),
    skills: z
      .array(requiredText(50, 'Enter a skill'))
      .max(50, 'Use at most 50 skills')
      .default([])
      .transform(uniqueSkills),
    deadline: optional(dateOnlySchema),
    postUrl: optional(httpLink),
    source: optional(jobSourceSchema),
    description: optional(text(20_000)),
    status: jobStatusSchema.default('SAVED'),
    appliedDate: optional(dateOnlySchema),
    nextStep: optional(text(200)),
    nextStepDate: optional(dateOnlySchema),
    notes: optional(text(5_000)),
    applyMethods: z.array(jobApplyMethodSchema).max(20).default([]),
    people: z.array(jobPersonSchema).max(20).default([]),
  })
  .strict();

/**
 * Rules that involve two fields. The API also checks an edit with these, after
 * combining it with the saved job.
 */
export function findJobIssues(
  job: Pick<
    z.output<typeof jobFields>,
    'experienceMin' | 'experienceMax' | 'nextStep' | 'nextStepDate'
  >,
): { field: 'experienceMax' | 'nextStep'; message: string }[] {
  const { experienceMin: min, experienceMax: max } = job;
  const issues: ReturnType<typeof findJobIssues> = [];
  if (min !== null && max !== null && min > max) {
    issues.push({
      field: 'experienceMax',
      message: "Can't be less than the minimum",
    });
  }
  if (job.nextStepDate && !job.nextStep) {
    issues.push({
      field: 'nextStep',
      message: 'Enter the next step for this date',
    });
  }
  return issues;
}

function checkJob(
  job: Parameters<typeof findJobIssues>[0],
  ctx: z.RefinementCtx,
): void {
  for (const { field, message } of findJobIssues(job)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message });
  }
}

/** The add and edit form. Only the title is required. */
export const jobFormSchema = jobFields.superRefine(checkJob);

export type JobFormInput = z.input<typeof jobFormSchema>;

// The user's date comes from the browser: in India the server can still be on
// yesterday's.
const today = dateOnlySchema;

/** Body of POST /jobs. */
export const createJobSchema = jobFields
  .extend({ today })
  .superRefine(checkJob);

export type CreateJobInput = z.output<typeof createJobSchema>;

/**
 * Body of PATCH /jobs/:id. A field that isn't sent stays as it is, and one sent
 * as null or '' is cleared. Sending `applyMethods` or `people` replaces that
 * whole list.
 */
export const updateJobSchema = jobFields.partial().extend({ today });

export type UpdateJobInput = z.output<typeof updateJobSchema>;

/** Body of PATCH /jobs/:id/status. */
export const changeJobStatusSchema = z
  .object({ status: jobStatusSchema, today })
  .strict();

export type ChangeJobStatusInput = z.infer<typeof changeJobStatusSchema>;

export const jobSortSchema = z.enum([
  'createdAt',
  'title',
  'company',
  'status',
  'appliedDate',
  'nextStepDate',
  'deadline',
]);
export type JobSort = z.infer<typeof jobSortSchema>;

const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value);

/** One or more values: `?status=SAVED,APPLIED` or `?status=SAVED&status=…`. */
const anyOf = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (value) =>
      typeof value === 'string' ? value.split(',').filter(Boolean) : value,
    z.array(schema).max(20).default([]),
  );

/** Query of GET /jobs. */
export const listJobsQuerySchema = z
  .object({
    /** Every word must appear in the title, company or location. */
    q: text(100).default(''),
    status: anyOf(jobStatusSchema),
    source: anyOf(jobSourceSchema),
    workMode: anyOf(jobWorkModeSchema),
    jobType: anyOf(jobTypeSchema),
    applyMethod: anyOf(jobApplyMethodTypeSchema),
    addedBy: anyOf(jobAddedBySchema),
    /** Next step on or before this day. Send today for follow-ups due. */
    dueBy: z.preprocess(emptyToUndefined, dateOnlySchema.optional()),
    sort: z.preprocess(emptyToUndefined, jobSortSchema.default('createdAt')),
    order: z.preprocess(
      emptyToUndefined,
      z.enum(['asc', 'desc']).default('desc'),
    ),
    page: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(10_000).default(1),
    ),
    pageSize: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(100).default(20),
    ),
  })
  .strict();

export type ListJobsQuery = z.output<typeof listJobsQuerySchema>;

const applyMethodResponse = z.object({
  type: jobApplyMethodTypeSchema,
  value: z.string(),
  note: z.string().nullable(),
});

/** A job as the list returns it, without its longer fields. */
export const jobListItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  company: z.string().nullable(),
  location: z.string().nullable(),
  workMode: jobWorkModeSchema.nullable(),
  jobType: jobTypeSchema.nullable(),
  source: jobSourceSchema.nullable(),
  status: jobStatusSchema,
  deadline: dateOnlySchema.nullable(),
  appliedDate: dateOnlySchema.nullable(),
  nextStep: z.string().nullable(),
  nextStepDate: dateOnlySchema.nullable(),
  applyMethods: z.array(applyMethodResponse),
  addedBy: jobAddedBySchema,
  createdAt: z.string().datetime(),
});

export type JobListItem = z.infer<typeof jobListItemSchema>;

export const jobListSchema = z.object({
  items: z.array(jobListItemSchema),
  /** Matching jobs on all pages. */
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});

export type JobListResponse = z.infer<typeof jobListSchema>;

/** A job with everything saved about it. */
export const jobSchema = jobListItemSchema.extend({
  experienceMin: z.number().int().nullable(),
  experienceMax: z.number().int().nullable(),
  salary: z.string().nullable(),
  skills: z.array(z.string()),
  postUrl: z.string().nullable(),
  description: z.string().nullable(),
  notes: z.string().nullable(),
  people: z.array(
    z.object({
      name: z.string(),
      role: jobPersonRoleSchema,
      email: z.string().nullable(),
      phone: z.string().nullable(),
      profileUrl: z.string().nullable(),
    }),
  ),
  /** Oldest first. The first one, from null, is when the job was added. */
  statusChanges: z.array(
    z.object({
      fromStatus: jobStatusSchema.nullable(),
      toStatus: jobStatusSchema,
      changedAt: z.string().datetime(),
    }),
  ),
  updatedAt: z.string().datetime(),
});

export type JobResponse = z.infer<typeof jobSchema>;
