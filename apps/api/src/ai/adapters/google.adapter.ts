import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { ChatAdapter } from './chat-adapter';

export const googleAdapter: ChatAdapter = {
  // Google's SDK takes no `fetch`, so the address checks don't apply here. The
  // URL always comes from the catalog, never from a user.
  create: ({ apiKey, model, baseUrl, maxOutputTokens }) =>
    new ChatGoogleGenerativeAI({
      apiKey,
      model,
      maxRetries: 0,
      baseUrl,
      maxOutputTokens,
    }),
  structuredOutput: { method: 'jsonSchema' },
};
