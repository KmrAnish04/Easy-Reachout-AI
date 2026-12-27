import { z } from 'zod';

/** Query of GET /tool-calls. */
export const listToolCallsQuerySchema = z
  .object({
    /** The `nextCursor` of the page before. */
    cursor: z.string().max(100).optional(),
  })
  .strict();

export type ListToolCallsQuery = z.output<typeof listToolCallsQuerySchema>;

/** One call that an AI agent made with an access token. */
export const toolCallSchema = z.object({
  id: z.string(),
  /** The agent got this id too, so the call can be found in its chat. */
  requestId: z.string(),
  /** Such as "add_job". It can be a name that doesn't exist. */
  tool: z.string(),
  /** Such as "added", or "failed" if there is an error. */
  result: z.string(),
  error: z.string().nullable(),
  /** Also there after the token is revoked. */
  token: z.object({ name: z.string(), last4: z.string() }).nullable(),
  /** Null if the call was about no single job, or the job was deleted. */
  job: z
    .object({
      id: z.string(),
      title: z.string(),
      company: z.string().nullable(),
    })
    .nullable(),
  createdAt: z.string().datetime(),
});

export type ToolCallResponse = z.infer<typeof toolCallSchema>;

/** Newest first. */
export const toolCallListSchema = z.object({
  items: z.array(toolCallSchema),
  /** Null on the last page. */
  nextCursor: z.string().nullable(),
});

export type ToolCallListResponse = z.infer<typeof toolCallListSchema>;
