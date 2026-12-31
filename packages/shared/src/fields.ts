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
