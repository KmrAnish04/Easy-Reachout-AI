import { z } from 'zod';

export const aiCatalogModelSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  /** What the model is best suited to. Users may still pick it for the other. */
  tier: z.enum(['FAST', 'SMART']),
  /** RETIRED models can't be picked any more, but may have been before. */
  status: z.enum(['ACTIVE', 'DEPRECATED', 'RETIRED']),
  supportsVision: z.boolean(),
  supportsTools: z.boolean(),
  supportsStructuredOutput: z.boolean(),
  /** In tokens. */
  contextWindow: z.number().int(),
});

export type AiCatalogModel = z.infer<typeof aiCatalogModelSchema>;

export const aiCatalogProviderSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** A custom endpoint: users give its URL and type the model's name. */
  isCustom: z.boolean(),
  models: z.array(aiCatalogModelSchema),
});

export type AiCatalogProvider = z.infer<typeof aiCatalogProviderSchema>;

/** `GET /ai/catalog`: the providers users can add their own keys for. */
export const aiCatalogSchema = z.array(aiCatalogProviderSchema);
