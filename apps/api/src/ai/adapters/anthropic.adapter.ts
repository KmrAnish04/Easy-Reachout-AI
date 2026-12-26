import { ChatAnthropic } from '@langchain/anthropic';
import { ChatAdapter } from './chat-adapter';

export const anthropicAdapter: ChatAdapter = {
  create: ({ apiKey, model, baseUrl, maxOutputTokens, fetch }) =>
    new ChatAnthropic({
      apiKey,
      model,
      maxRetries: 0,
      maxTokens: maxOutputTokens,
      anthropicApiUrl: baseUrl,
      clientOptions: { fetch },
    }),
  // The default forces a tool call, which fails on models that think.
  structuredOutput: { method: 'jsonSchema' },
};
