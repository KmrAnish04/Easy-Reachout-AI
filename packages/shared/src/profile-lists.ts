import { z } from 'zod';
import {
  country,
  dateOnlySchema,
  email,
  httpLink,
  listOf,
  optional,
  phone,
  requiredText,
  text,
  withoutExactRepeats,
  yesNo,
} from './fields';
import { jobTypeSchema, jobWorkModeSchema } from './jobs';
import type { ProfileSection } from './profile';

export const linkTypeSchema = z.enum([
  'LINKEDIN',
  'GITHUB',
  'PORTFOLIO',
  'LEETCODE',
  'OTHER',
]);
export type LinkType = z.infer<typeof linkTypeSchema>;

export const skillCategorySchema = z.enum([
  'LANGUAGE',
  'FRAMEWORK',
  'DATABASE',
  'CLOUD',
  'TOOL',
  'CONCEPT',
  'SOFT_SKILL',
  'OTHER',
]);
export type SkillCategory = z.infer<typeof skillCategorySchema>;

export const skillLevelSchema = z.enum([
  'BEGINNER',
  'INTERMEDIATE',
  'ADVANCED',
  'EXPERT',
]);
export type SkillLevel = z.infer<typeof skillLevelSchema>;

export const educationLevelSchema = z.enum([
  'CLASS_10',
  'CLASS_12',
  'DIPLOMA',
  'BACHELORS',
  'MASTERS',
  'DOCTORATE',
  'OTHER',
]);
export type EducationLevel = z.infer<typeof educationLevelSchema>;

export const achievementTypeSchema = z.enum([
  'AWARD',
  'PUBLICATION',
  'PATENT',
  'TALK',
  'OPEN_SOURCE',
  'VOLUNTEERING',
  'OTHER',
]);
export type AchievementType = z.infer<typeof achievementTypeSchema>;

export const languageLevelSchema = z.enum([
  'BASIC',
  'CONVERSATIONAL',
  'PROFESSIONAL',
  'FLUENT',
  'NATIVE',
]);
export type LanguageLevel = z.infer<typeof languageLevelSchema>;

export const workAuthorizationStatusSchema = z.enum([
  'CITIZEN',
  'PERMANENT_RESIDENT',
  'VISA',
  'NOT_AUTHORIZED',
]);
export type WorkAuthorizationStatus = z.infer<
  typeof workAuthorizationStatusSchema
>;

const years = z
  .number({ invalid_type_error: 'Enter a number of years' })
  .min(0, 'Use 0 or more')
  .max(60, 'Use 60 or less')
  .refine(
    (value) => Math.round(value * 10) / 10 === value,
    'Use at most 1 decimal',
  );

const day = optional(dateOnlySchema);

/** Ids of entries in another list. */
const entryIds = listOf(text(50), 200, withoutExactRepeats);

/**
 * The sections that are lists, and the fields of one entry. Only what an entry
 * can't do without is required: null means "not answered".
 */
export const profileEntryFields = {
  links: z
    .object({
      type: linkTypeSchema,
      /** Names a link of type OTHER. */
      label: optional(text(100)),
      url: httpLink,
    })
    .strict(),

  /** In order of priority. */
  target_roles: z
    .object({
      title: requiredText(200, 'Enter a role'),
      /** Null means the general one is used. The same goes for `summary`. */
      headline: optional(text(200)),
      summary: optional(text(5_000)),
    })
    .strict(),

  skills: z
    .object({
      name: requiredText(100, 'Enter a skill'),
      category: optional(skillCategorySchema),
      level: optional(skillLevelSchema),
      /** Used instead of the years calculated from the linked jobs. */
      yearsOverride: optional(years),
      /** Where it was used. Also changed by `skillIds` on the other side. */
      experienceIds: entryIds,
      projectIds: entryIds,
    })
    .strict(),

  experience: z
    .object({
      company: requiredText(200, 'Enter a company'),
      title: requiredText(200, 'Enter a job title'),
      jobType: optional(jobTypeSchema),
      location: optional(text(200)),
      workMode: optional(jobWorkModeSchema),
      startDate: day,
      endDate: day,
      /** A job that isn't current and has no end is missing its end date. */
      isCurrent: z.boolean().default(false),
      description: optional(text(5_000)),
      reasonForLeaving: optional(text(1_000)),
      skillIds: entryIds,
    })
    .strict(),

  projects: z
    .object({
      name: requiredText(200, 'Enter a project name'),
      role: optional(text(200)),
      links: listOf(httpLink, 10, withoutExactRepeats),
      startDate: day,
      endDate: day,
      isCurrent: z.boolean().default(false),
      description: optional(text(5_000)),
      skillIds: entryIds,
    })
    .strict(),

  education: z
    .object({
      level: optional(educationLevelSchema),
      school: requiredText(200, 'Enter a school'),
      degree: optional(text(200)),
      field: optional(text(200)),
      startDate: day,
      /** In the future, it's the expected graduation. */
      endDate: day,
      /** Such as "8.4" or "First class". */
      grade: optional(text(50)),
      /** Such as "10" or "percent". */
      gradeScale: optional(text(50)),
    })
    .strict(),

  certifications: z
    .object({
      name: requiredText(200, 'Enter a certification'),
      issuer: optional(text(200)),
      issuedDate: day,
      expiryDate: day,
      /** The issuer's ID for it. */
      credentialId: optional(text(200)),
      url: optional(httpLink),
    })
    .strict(),

  achievements: z
    .object({
      type: achievementTypeSchema,
      title: requiredText(200, 'Enter a title'),
      /** Who gave, published or hosted it. */
      organization: optional(text(200)),
      date: day,
      url: optional(httpLink),
      description: optional(text(5_000)),
    })
    .strict(),

  languages: z
    .object({
      name: requiredText(100, 'Enter a language'),
      level: optional(languageLevelSchema),
    })
    .strict(),

  work_authorization: z
    .object({
      country,
      status: optional(workAuthorizationStatusSchema),
      visaType: optional(text(100)),
      expiryDate: day,
      needsSponsorshipNow: yesNo,
      needsSponsorshipLater: yesNo,
    })
    .strict(),

  saved_answers: z
    .object({
      question: requiredText(1_000, 'Enter the question'),
      answer: requiredText(5_000, 'Enter the answer'),
    })
    .strict(),

  /** Private. */
  references: z
    .object({
      name: requiredText(200, 'Enter a name'),
      relationship: optional(text(200)),
      company: optional(text(200)),
      email: optional(email),
      phone: optional(phone),
    })
    .strict(),
} satisfies Partial<Record<ProfileSection, z.AnyZodObject>>;

export type ProfileListSection = keyof typeof profileEntryFields;

/** The fields with rules, if the entry has them. */
interface EntryDates {
  startDate?: string | null;
  endDate?: string | null;
  isCurrent?: boolean;
  issuedDate?: string | null;
  expiryDate?: string | null;
  [otherField: string]: unknown;
}

/**
 * Rules that involve two fields. The API also checks an edit with these, after
 * combining it with the saved entry.
 */
export function findEntryIssues(
  entry: EntryDates,
): { field: 'endDate' | 'expiryDate'; message: string }[] {
  const { startDate, endDate, isCurrent, issuedDate, expiryDate } = entry;
  const issues: ReturnType<typeof findEntryIssues> = [];
  if (isCurrent && endDate) {
    issues.push({
      field: 'endDate',
      message: "Something current can't have an end date",
    });
  }
  if (startDate && endDate && startDate > endDate) {
    issues.push({
      field: 'endDate',
      message: "Can't be before the start date",
    });
  }
  if (issuedDate && expiryDate && issuedDate > expiryDate) {
    issues.push({
      field: 'expiryDate',
      message: "Can't be before the issue date",
    });
  }
  return issues;
}

function checkEntry(entry: EntryDates, ctx: z.RefinementCtx): void {
  for (const { field, message } of findEntryIssues(entry)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message });
  }
}

/** Bodies of POST /profile/:section, which adds one entry at the end. */
export const createProfileEntrySchemas = {
  ...profileEntryFields,
  experience: profileEntryFields.experience.superRefine(checkEntry),
  projects: profileEntryFields.projects.superRefine(checkEntry),
  education: profileEntryFields.education.superRefine(checkEntry),
  certifications: profileEntryFields.certifications.superRefine(checkEntry),
};

export type NewProfileEntry = {
  [S in ProfileListSection]: z.output<(typeof createProfileEntrySchemas)[S]>;
};

/**
 * Bodies of PATCH /profile/:section/:id. A field that isn't sent stays as it
 * is, and one sent as null or '' is cleared, unless it's required. A list of
 * ids or links that is sent replaces the old one.
 */
export const updateProfileEntrySchemas = {
  links: profileEntryFields.links.partial(),
  target_roles: profileEntryFields.target_roles.partial(),
  skills: profileEntryFields.skills.partial(),
  experience: profileEntryFields.experience.partial(),
  projects: profileEntryFields.projects.partial(),
  education: profileEntryFields.education.partial(),
  certifications: profileEntryFields.certifications.partial(),
  achievements: profileEntryFields.achievements.partial(),
  languages: profileEntryFields.languages.partial(),
  work_authorization: profileEntryFields.work_authorization.partial(),
  saved_answers: profileEntryFields.saved_answers.partial(),
  references: profileEntryFields.references.partial(),
};

export type ProfileEntryChanges = {
  [S in ProfileListSection]: z.output<(typeof updateProfileEntrySchemas)[S]>;
};

/**
 * Body of PATCH …/:id/position, which moves one entry of a list: 0 makes it the
 * first, and a number past the end makes it the last.
 */
export const moveProfileEntrySchema = z
  .object({ position: z.number().int().min(0).max(100_000) })
  .strict();
export type MoveProfileEntryInput = z.output<typeof moveProfileEntrySchema>;

/** The lists whose entries have highlights. */
export type SectionWithHighlights = 'experience' | 'projects';

/** One achievement under a job or project. Body of its POST and PATCH. */
export const highlightSchema = z
  .object({ text: requiredText(1_000, 'Enter a highlight') })
  .strict();
export type HighlightInput = z.output<typeof highlightSchema>;

export interface ProfileHighlight extends HighlightInput {
  id: string;
}

/** An entry as the API returns it. Its highlights are changed on their own. */
export type ProfileEntry = {
  [S in ProfileListSection]: { id: string } & NewProfileEntry[S] &
    (S extends SectionWithHighlights
      ? { highlights: ProfileHighlight[] }
      : unknown);
};
