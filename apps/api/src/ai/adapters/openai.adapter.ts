import { ChatOpenAI } from '@langchain/openai';
import { ChatAdapter, ChatModelOptions } from './chat-adapter';

const create = (
  { apiKey, model, baseUrl, maxOutputTokens, fetch }: ChatModelOptions,
  useResponsesApi?: false,
) =>
  new ChatOpenAI({
    apiKey,
    model,
    maxRetries: 0,
    maxTokens: maxOutputTokens,
    configuration: { baseURL: baseUrl, fetch },
    ...(useResponsesApi === false && { useResponsesApi }),
  });

const structuredOutput = { method: 'jsonSchema', strict: true };

export const openaiAdapter: ChatAdapter = {
  create: (options) => create(options),
  structuredOutput,
};

/** OpenRouter and custom endpoints, which may only have chat completions. */
export const openaiCompatibleAdapter: ChatAdapter = {
  create: (options) => create(options, false),
  structuredOutput,
};
