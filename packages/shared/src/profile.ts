import { z } from 'zod';
import {
  dateOnlySchema,
  email,
  optional,
  phone,
  requiredText,
  text,
  withoutRepeats,
} from './fields';
import { jobTypeSchema, jobWorkModeSchema } from './jobs';

/** Every section of the profile, by the name used in the API and by agents. */
export const profileSectionSchema = z.enum([
  'contact',
  'links',
  'summary',
  'target_roles',
  'skills',
  'experience',
  'projects',
  'education',
  'certifications',
  'achievements',
  'languages',
  'preferences',
  'work_authorization',
  'screening',
  'saved_answers',
  'pay',
  'demographics',
  'references',
]);
export type ProfileSection = z.infer<typeof profileSectionSchema>;

export const payPeriodSchema = z.enum(['YEAR', 'MONTH', 'DAY', 'HOUR']);
export type PayPeriod = z.infer<typeof payPeriodSchema>;

export const demographicFieldSchema = z.enum([
  'DATE_OF_BIRTH',
  'GENDER',
  'PRONOUNS',
  'ETHNICITY',
  'VETERAN',
  'DISABILITY',
  'ORIENTATION',
]);
export type DemographicField = z.infer<typeof demographicFieldSchema>;

/** A list where empty means "not answered", so null and missing become []. */
const listOf = <T extends z.ZodType<string>>(item: T, max: number) =>
  z.preprocess(
    (value) => value ?? [],
    z
      .array(item)
      .max(max, `Use at most ${max}`)
      .transform((values): z.output<T>[] => withoutRepeats(values)),
  ) as z.ZodEffects<
    z.ZodTypeAny,
    z.output<T>[],
    z.input<T>[] | null | undefined
  >;

const wholeNumber = (max: number) =>
  z
    .number({ invalid_type_error: 'Use a whole number' })
    .int('Use a whole number')
    .min(0, 'Use 0 or more')
    .max(max, `Use ${max} or less`);

const amount = z
  .number({ invalid_type_error: 'Enter an amount' })
  .min(0, 'Use 0 or more')
  // The most the database column can hold.
  .max(999_999_999_999.99, 'This amount is too large')
  .refine(
    (value) => Math.round(value * 100) / 100 === value,
    'Use at most 2 decimals',
  );

/** The usual code for a country: "in" gives IN, and UK gives GB. */
function toCountryCode(value: string): string | null {
  if (!/^[a-z]{2}$/i.test(value)) return null;
  const { region } = new Intl.Locale('und', { region: value });
  const names = new Intl.DisplayNames('en', {
    type: 'region',
    fallback: 'none',
  });
  return region && names.of(region) ? region : null;
}

const country = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const code = toCountryCode(value);
    if (code) return code;
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Enter a two-letter country code, such as IN',
    });
    return z.NEVER;
  });

const currency = z
  .string()
  .trim()
  .toUpperCase()
  .refine(
    (value) => Intl.supportedValuesOf('currency').includes(value),
    'Enter a three-letter currency code, such as INR',
  );

const dateOfBirth = dateOnlySchema.refine(
  (day) => day < new Date().toISOString().slice(0, 10),
  'Enter a date in the past',
);

const yesNo = optional(z.boolean());
const details = optional(text(1000));

/**
 * The sections that hold single facts. Every field is optional: null, or an
 * empty list, means "not answered", which is different from false.
 */
export const profileFactSchemas = {
  contact: z
    .object({
      legalFirstName: optional(text(100)),
      legalLastName: optional(text(100)),
      preferredName: optional(text(100)),
      /** For job applications. It may differ from the login email. */
      applicationEmail: optional(email),
      phone: optional(phone),
      street: optional(text(300)),
      city: optional(text(100)),
      state: optional(text(100)),
      postalCode: optional(text(20)),
      country: optional(country),
    })
    .strict(),

  summary: z
    .object({
      headline: optional(text(200)),
      summary: optional(text(5_000)),
    })
    .strict(),

  preferences: z
    .object({
      jobTypes: listOf(jobTypeSchema, 10),
      workModes: listOf(jobWorkModeSchema, 10),
      cities: listOf(requiredText(100, 'Enter a city'), 50),
      willingToRelocate: yesNo,
      /** Per week. */
      maxOfficeDays: optional(wholeNumber(7)),
      maxTravelPercent: optional(wholeNumber(100)),
      /** Night or rotating shifts. */
      willingToDoShifts: yesNo,
      willingToBeOnCall: yesNo,
      /** 0 means the user can start at once. */
      noticePeriodDays: optional(wholeNumber(365)),
      lastWorkingDay: optional(dateOnlySchema),
      earliestStart: optional(dateOnlySchema),
      companiesToAvoid: listOf(requiredText(200, 'Enter a company'), 100),
    })
    .strict(),

  screening: z
    .object({
      isOver18: yesNo,
      over18Details: details,
      hasNonCompete: yesNo,
      nonCompeteDetails: details,
      isGovernmentOfficial: yesNo,
      governmentDetails: details,
      acceptsBackgroundCheck: yesNo,
      backgroundCheckDetails: details,
      hasDrivingLicence: yesNo,
      drivingLicenceDetails: details,
      hasSecurityClearance: yesNo,
      securityClearanceDetails: details,
    })
    .strict(),

  /** Private. Every amount is in the same currency, for the same period. */
  pay: z
    .object({
      currentFixedPay: optional(amount),
      currentVariablePay: optional(amount),
      expectedPay: optional(amount),
      minimumPay: optional(amount),
      payCurrency: optional(currency),
      payPeriod: optional(payPeriodSchema),
    })
    .strict(),

  /** Private. */
  demographics: z
    .object({
      dateOfBirth: optional(dateOfBirth),
      gender: optional(text(100)),
      pronouns: optional(text(100)),
      ethnicity: optional(text(100)),
      isVeteran: yesNo,
      hasDisability: yesNo,
      orientation: optional(text(100)),
      /** Answered with "prefer not to say". These fields are null. */
      declinedDemographics: listOf(demographicFieldSchema, 10),
    })
    .strict(),
} satisfies Partial<Record<ProfileSection, z.AnyZodObject>>;

/** What GET and PATCH /profile/:section return for each of these sections. */
export type ProfileFacts = {
  [S in keyof typeof profileFactSchemas]: z.output<
    (typeof profileFactSchemas)[S]
  >;
};

/** The field that each "prefer not to say" is about. */
export const demographicFields = {
  DATE_OF_BIRTH: 'dateOfBirth',
  GENDER: 'gender',
  PRONOUNS: 'pronouns',
  ETHNICITY: 'ethnicity',
  VETERAN: 'isVeteran',
  DISABILITY: 'hasDisability',
  ORIENTATION: 'orientation',
} as const satisfies Record<
  DemographicField,
  keyof ProfileFacts['demographics']
>;

/**
 * Bodies of PATCH /profile/:section. A field that isn't sent stays as it is,
 * and one sent as null or '' is cleared. A list that is sent replaces the old
 * one.
 *
 * An answer and "prefer not to say" replace each other: sending `gender` takes
 * GENDER out of `declinedDemographics`, and declining it clears `gender`.
 */
export const updateProfileFactSchemas = {
  contact: profileFactSchemas.contact.partial(),
  summary: profileFactSchemas.summary.partial(),
  preferences: profileFactSchemas.preferences.partial(),
  screening: profileFactSchemas.screening.partial(),
  pay: profileFactSchemas.pay.partial(),
  demographics: profileFactSchemas.demographics
    .partial()
    .superRefine((changes, ctx) => {
      for (const declined of changes.declinedDemographics ?? []) {
        const field = demographicFields[declined];
        if (changes[field] === undefined || changes[field] === null) continue;
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message: 'Answer this or decline it, not both',
        });
      }
    }),
};

export type ProfileFactChanges = {
  [S in keyof typeof updateProfileFactSchemas]: z.output<
    (typeof updateProfileFactSchemas)[S]
  >;
};
