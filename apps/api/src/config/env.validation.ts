import { z } from 'zod';
import { parseKeyRing } from '../ai/crypto/key-ring';

const envObject = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.string().default('3001'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  AI_KEY_ENC_KEYS: z.string(),
  AI_KEY_ENC_ACTIVE_VERSION: z
    .string()
    .regex(/^[1-9]\d*$/, 'must be a positive whole number'),
});

const envSchema = envObject.superRefine((env, ctx) => {
  const fail = (path: string, message: string) =>
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });

  try {
    const keys = parseKeyRing(env.AI_KEY_ENC_KEYS);
    if (!keys.has(Number(env.AI_KEY_ENC_ACTIVE_VERSION))) {
      fail('AI_KEY_ENC_ACTIVE_VERSION', 'has no key in AI_KEY_ENC_KEYS');
    }
  } catch (error) {
    fail('AI_KEY_ENC_KEYS', (error as Error).message);
  }
});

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
