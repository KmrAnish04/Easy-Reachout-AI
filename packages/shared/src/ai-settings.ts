import { z } from 'zod';

/** Which of the user's keys and models to use for one tier. */
export const aiModelChoiceSchema = z
  .object({
    credentialId: z.string().min(1).max(50),
    /** A catalog model of the key's provider. */
    modelId: z.string().min(1).max(50).nullable(),
    /** For custom endpoints, which have no catalog models. */
    customModelName: z.string().trim().min(1).max(200).nullable(),
  })
  .strict()
  .refine(
    (choice) => (choice.modelId === null) !== (choice.customModelName === null),
    'Set either modelId or customModelName',
  );

export type AiModelChoice = z.infer<typeof aiModelChoiceSchema>;

/** `GET /ai/settings` returns this and `PUT /ai/settings` replaces it. */
export const aiSettingsSchema = z
  .object({
    /** PLATFORM: the app's keys and models. BYOK: the user's own. */
    mode: z.enum(['PLATFORM', 'BYOK']),
    /** Use the app's keys when the user's own key is missing or invalid. */
    allowPlatformFallback: z.boolean(),
    /** Only used in BYOK mode, but kept when the mode changes. */
    models: z
      .object({
        FAST: aiModelChoiceSchema.nullable(),
        SMART: aiModelChoiceSchema.nullable(),
      })
      .strict(),
  })
  .strict();

export type AiSettings = z.infer<typeof aiSettingsSchema>;
