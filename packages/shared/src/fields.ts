import { z } from 'zod';

// Checks for single fields, used by the jobs and the profile schemas.

export const LINK_MESSAGE =
  'Enter a full link starting with http:// or https://';
export const PHONE_MESSAGE = 'Enter a valid phone number';

export const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters`)
    // Postgres can't store this character.
    .refine((value) => !value.includes('\0'), 'Has an invalid character');

export const requiredText = (max: number, message: string) =>
  text(max).refine((value) => value !== '', message);

/** Lets a form send an empty input: '' and a missing field become null. */
export const optional = <T extends z.ZodTypeAny>(schema: T) =>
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
export const isHttpLink = (value: string) =>
  /^https?:\/\//i.test(value) && z.string().url().safeParse(value).success;

export const isPhone = (value: string) =>
  /^\+?[\d\s().-]+$/.test(value) && value.replace(/\D/g, '').length >= 6;

export const httpLink = text(2000).refine(isHttpLink, LINK_MESSAGE);
export const email = text(254).pipe(z.string().email('Invalid email format'));
export const phone = text(40).refine(isPhone, PHONE_MESSAGE);

/** True, false, or null for "not answered". */
export const yesNo = optional(z.boolean());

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

export const country = z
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

/** A calendar day with no time or time zone, as YYYY-MM-DD. */
export const dateOnlySchema = z.string().refine((value) => {
  if (!/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  // Catches days that don't exist, such as 30 February.
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}, 'Enter a valid date (YYYY-MM-DD)');

/** Drops repeats, ignoring capitals, and keeps the first spelling. */
export const withoutRepeats = <T extends string>(values: T[]): T[] => {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = value.toLowerCase();
    return seen.has(key) ? false : seen.add(key);
  });
};

/** For values where capitals matter, such as links and ids. */
export const withoutExactRepeats = <T extends string>(values: T[]): T[] => [
  ...new Set(values),
];

/** A list where empty means "not answered", so null and missing become []. */
export const listOf = <T extends z.ZodType<string>>(
  item: T,
  max: number,
  dropRepeats: <V extends string>(values: V[]) => V[] = withoutRepeats,
) =>
  z.preprocess(
    (value) => value ?? [],
    z
      .array(item)
      .max(max, `Use at most ${max}`)
      .transform((values): z.output<T>[] => dropRepeats(values)),
  ) as z.ZodEffects<
    z.ZodTypeAny,
    z.output<T>[],
    z.input<T>[] | null | undefined
  >;

/** One or more values: `?status=SAVED,APPLIED` or `?status=SAVED&status=…`. */
export const anyOf = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (value) =>
      typeof value === 'string' ? value.split(',').filter(Boolean) : value,
    z.array(schema).max(20).default([]),
  );
