import { z } from 'zod';
import { parseKeyRing } from '../ai/crypto/key-ring';

const DEFAULT_FRONTEND_URL = 'http://localhost:3000';

/** CORS compares origins exactly, so a path or trailing slash never matches. */
function isOrigin(value: string): boolean {
  try {
    return new URL(value).origin === value;
  } catch {
    return false;
  }
}

const wholeNumber = z
  .string()
  .regex(/^\d+$/, 'must be a whole number')
  .transform(Number);

/**
 * Secrets that .env.example has shown. They're public, so anyone could sign
 * tokens with them. Values stay here after the example changes, because a
 * copied .env can still have them.
 */
const PUBLISHED_SECRETS = [
  'your-super-secret-jwt-key-min-32-characters-long-replace-this',
  'your-different-refresh-secret-min-32-characters-long-replace-this',
  'Xy9vK2mN8pQ4rS6tU7wV0xY1zA3bC5dE6fG8hI0jK2l=',
];

const jwtSecret = (name: string) =>
  z
    .string()
    .min(32, `${name} must be at least 32 characters`)
    .refine(
      (value) => !PUBLISHED_SECRETS.includes(value.trim()),
      'is an example value; generate one with: openssl rand -base64 32',
    );

const envObject = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: wholeNumber
    .refine((port) => port >= 1 && port <= 65535, 'must be 1 to 65535')
    .default('3001'),
  FRONTEND_URL: z
    .string()
    .refine(
      isOrigin,
      'must look like https://app.example.com, with no path or trailing slash',
    )
    .optional(),
  TRUST_PROXY_HOPS: wholeNumber.default('0'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: jwtSecret('JWT_SECRET'),
  JWT_REFRESH_SECRET: jwtSecret('JWT_REFRESH_SECRET'),
  AI_KEY_ENC_KEYS: z.string(),
  AI_KEY_ENC_ACTIVE_VERSION: z
    .string()
    .regex(/^[1-9]\d*$/, 'must be a positive whole number'),
  PLATFORM_AI_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  PLATFORM_AI_DAILY_CAP_USD: z
    .string()
    .regex(/^\d+(\.\d+)?$/, 'must be an amount in USD, such as 5 or 2.50')
    .default('5')
    .transform(Number),
});

const checkedEnv = envObject.superRefine((env, ctx) => {
  const fail = (path: string, message: string) =>
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });

  if (env.NODE_ENV === 'production' && !env.FRONTEND_URL) {
    fail('FRONTEND_URL', 'is required in production');
  }
  // With one shared secret, a refresh token would pass as an access token.
  if (env.JWT_REFRESH_SECRET === env.JWT_SECRET) {
    fail('JWT_REFRESH_SECRET', 'must be different from JWT_SECRET');
  }

  try {
    const keys = parseKeyRing(env.AI_KEY_ENC_KEYS);
    if (!keys.has(Number(env.AI_KEY_ENC_ACTIVE_VERSION))) {
      fail('AI_KEY_ENC_ACTIVE_VERSION', 'has no key in AI_KEY_ENC_KEYS');
    }
  } catch (error) {
    fail('AI_KEY_ENC_KEYS', (error as Error).message);
  }
});

const envSchema = checkedEnv.transform((env) => ({
  ...env,
  FRONTEND_URL: env.FRONTEND_URL ?? DEFAULT_FRONTEND_URL,
}));

export type Environment = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Environment {
  try {
    return envSchema.parse(config);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const messages = error.errors.map(
        (err) => `${err.path.join('.')}: ${err.message}`,
      );
      throw new Error(
        `❌ Environment validation failed:\n${messages.join('\n')}`,
      );
    }
    throw error;
  }
}
