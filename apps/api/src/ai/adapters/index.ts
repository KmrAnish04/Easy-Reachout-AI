import type { AiAdapter } from '@prisma/client';
import { anthropicAdapter } from './anthropic.adapter';
import { ChatAdapter } from './chat-adapter';
import { googleAdapter } from './google.adapter';
import { openaiAdapter, openaiCompatibleAdapter } from './openai.adapter';

export const adapters: Record<AiAdapter, ChatAdapter> = {
  OPENAI: openaiAdapter,
  OPENAI_COMPATIBLE: openaiCompatibleAdapter,
  ANTHROPIC: anthropicAdapter,
  GOOGLE: googleAdapter,
};
