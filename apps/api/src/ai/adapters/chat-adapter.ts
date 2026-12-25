import type { StructuredOutputMethodOptions } from '@langchain/core/language_models/base';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';

export interface ChatModelOptions {
  apiKey: string;
  /** The name sent to the provider. */
  model: string;
  baseUrl: string;
  /** Left to the provider when undefined. */
  maxOutputTokens?: number;
  fetch: typeof globalThis.fetch;
}

/**
 * Builds a LangChain chat model for one kind of provider. LangChain's own
 * retries are off: `AiGateway` retries, so that each attempt gets its own row.
 */
export interface ChatAdapter {
  create(options: ChatModelOptions): BaseChatModel;
  /** How to ask this provider for output that follows a schema. */
  structuredOutput: StructuredOutputMethodOptions<false>;
}
