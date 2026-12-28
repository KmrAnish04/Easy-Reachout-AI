import { z } from 'zod';

const email = z.string().max(254).email('Invalid email format');

export const registerSchema = z
  .object({
    email,
    password: z.string().min(8, 'Password must be at least 8 characters'),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;

/** Has no password rules, so changing them never locks out existing users. */
export const loginSchema = z.object({ email, password: z.string() }).strict();

export type LoginInput = z.infer<typeof loginSchema>;

/** A user as the API returns it. */
export const userSchema = z.object({ id: z.string(), email: z.string() });

export type UserResponse = z.infer<typeof userSchema>;

function isTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Body of PATCH /auth/me. */
export const updateMeSchema = z
  .object({
    /** The browser's, such as "Asia/Kolkata". */
    timezone: z.string().max(100).refine(isTimezone, 'Unknown timezone'),
  })
  .strict();

export type UpdateMeInput = z.infer<typeof updateMeSchema>;
