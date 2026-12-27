import type { ToolCallListResponse } from '@easy-reachout-ai/shared';
import { api } from './axios';

/** One page, newest first. `cursor` is the `nextCursor` of the page before. */
export const listToolCalls = async (cursor?: string, signal?: AbortSignal) =>
  (
    await api.get<ToolCallListResponse>('/tool-calls', {
      params: { cursor },
      signal,
    })
  ).data;
