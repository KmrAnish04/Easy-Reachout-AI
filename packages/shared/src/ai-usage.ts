import { z } from 'zod';

/**
 * `GET /ai/usage`: what the user's calls on the app's keys cost this month.
 * Money is in micro-USD (1 USD = 1,000,000).
 */
export const aiUsageSchema = z.object({
  /** YYYY-MM, in UTC. */
  period: z.string(),
  /** Can end up slightly over the budget. */
  spentMicroUsd: z.number().int(),
  budgetMicroUsd: z.number().int(),
  /** Calls that cost something, so failed ones usually don't count. */
  requestCount: z.number().int(),
});

export type AiUsage = z.infer<typeof aiUsageSchema>;
