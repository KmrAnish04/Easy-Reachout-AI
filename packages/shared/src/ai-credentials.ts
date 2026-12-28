import { z } from 'zod';

export const createAiCredentialSchema = z.object({
  providerId: z.string().min(1).max(50),
  apiKey: z
    .string()
    .trim()
    .min(8, 'This key is too short')
    .max(500, 'This key is too long')
    .regex(/^[\x21-\x7e]+$/, 'A key has no spaces or special characters'),
  label: z.string().trim().min(1, 'Enter a name').max(100),
  /** Required for custom endpoints, not allowed for other providers. */
  baseUrl: z.string().trim().max(2000).url('Enter a full URL').optional(),
});

export type CreateAiCredentialInput = z.infer<typeof createAiCredentialSchema>;

/** A saved key as the API returns it. The key itself is never included. */
export const aiCredentialSchema = z.object({
  id: z.string(),
  providerId: z.string(),
  label: z.string(),
  baseUrl: z.string().nullable(),
  last4: z.string(),
  status: z.enum(['ACTIVE', 'INVALID', 'REVOKED']),
  lastVerifiedAt: z.string().datetime().nullable(),
  lastError: z.string().nullable(),
  createdAt: z.string().datetime(),
});

export type AiCredentialResponse = z.infer<typeof aiCredentialSchema>;

export const aiCredentialListSchema = z.array(aiCredentialSchema);
