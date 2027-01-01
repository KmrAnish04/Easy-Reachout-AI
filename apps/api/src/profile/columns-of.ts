import { z } from 'zod';

/** Selects the columns of a section, which have the same names as its fields. */
export function columnsOf<T extends z.ZodRawShape>(
  schema: z.ZodObject<T, 'strict'>,
): { [K in keyof T]: true } {
  return Object.fromEntries(
    Object.keys(schema.shape).map((field) => [field, true]),
  ) as { [K in keyof T]: true };
}
