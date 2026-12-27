import { z } from 'zod';
import { permissionSchema } from './permissions';

export const DEFAULT_TOKEN_DAYS = 90;
export const MAX_TOKEN_DAYS = 365;

/** Body of POST /access-tokens. */
export const createAccessTokenSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Enter a name')
      .max(100, 'Use at most 100 characters')
      // Postgres can't store this character.
      .refine((value) => !value.includes('\0'), 'Has an invalid character'),
    permissions: z
      .array(permissionSchema)
      .min(1, 'Choose at least one permission')
      .transform((permissions) => [...new Set(permissions)]),
    expiresInDays: z
      .number({ invalid_type_error: 'Use whole days' })
      .int('Use whole days')
      .min(1, 'Use 1 day or more')
      .max(MAX_TOKEN_DAYS, `Use ${MAX_TOKEN_DAYS} days or less`)
      .default(DEFAULT_TOKEN_DAYS),
  })
  .strict();

export type CreateAccessTokenInput = z.output<typeof createAccessTokenSchema>;

/** A saved token as the API returns it. The token itself is not included. */
export const accessTokenSchema = z.object({
  id: z.string(),
  name: z.string(),
  last4: z.string(),
  permissions: z.array(permissionSchema),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  lastUsedAt: z.string().datetime().nullable(),
});

export type AccessTokenResponse = z.infer<typeof accessTokenSchema>;

export const accessTokenListSchema = z.array(accessTokenSchema);

/** The answer to creating a token: the only time the token is shown. */
export const createdAccessTokenSchema = accessTokenSchema.extend({
  token: z.string(),
});

export type CreatedAccessTokenResponse = z.infer<
  typeof createdAccessTokenSchema
>;
