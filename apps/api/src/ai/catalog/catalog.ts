/**
 * The only place model names and prices live. After editing, run
 * `pnpm --filter api ai:sync-catalog`.
 *
 * Prices are micro-USD per million tokens (1 USD = 1,000,000), standard tier,
 * copied from each provider's pricing page on 2026-12-23:
 * - https://developers.openai.com/api/docs/pricing
 * - https://platform.claude.com/docs/en/about-claude/pricing
 * - https://aistudio.google.com/docs/pricing
 *
 * Some models charge more for very long prompts. `ai_model_prices` holds one
 * rate per model, so only the base rate is listed here.
 */
import type { AiAdapter, AiModelStatus, AiModelTier } from '@prisma/client';

export interface CatalogPrice {
  inputMicroUsdPerMTok: number;
  outputMicroUsdPerMTok: number;
  cachedInputMicroUsdPerMTok: number;
}

export interface CatalogModel {
  apiModelId: string;
  displayName: string;
  tier: AiModelTier;
  supportsVision: boolean;
  supportsTools: boolean;
  supportsStructuredOutput: boolean;
  contextWindow: number;
  maxOutputTokens: number;
  status: AiModelStatus;
  /** `apiModelId` of another model from the same provider. */
  replacedBy?: string;
  /** Offered on the app's keys. One per tier for each platform provider. */
  onPlatform: boolean;
  price: CatalogPrice;
}

export interface CatalogProvider {
  id: string;
  name: string;
  adapter: AiAdapter;
  /** Null for custom endpoints: the user supplies the URL. */
  defaultBaseUrl: string | null;
  platformEnabled: boolean;
  byokEnabled: boolean;
  models: CatalogModel[];
}

export interface CatalogPlan {
  id: string;
  name: string;
  monthlyAiBudgetMicroUsd: bigint;
  aiRequestsPerMinute: number;
}

export interface Catalog {
  providers: CatalogProvider[];
  plans: CatalogPlan[];
}

const capabilities = {
  supportsVision: true,
  supportsTools: true,
  supportsStructuredOutput: true,
};

export const catalog: Catalog = {
  providers: [
    {
      id: 'openai',
      name: 'OpenAI',
      adapter: 'OPENAI',
      defaultBaseUrl: 'https://api.openai.com/v1',
      platformEnabled: true,
      byokEnabled: true,
      models: [
        {
          ...capabilities,
          apiModelId: 'gpt-6-luna',
          displayName: 'GPT-6 Luna',
          tier: 'FAST',
          contextWindow: 1_050_000,
          maxOutputTokens: 128_000,
          status: 'ACTIVE',
          onPlatform: true,
          // Higher above 272,000 input tokens.
          price: {
            inputMicroUsdPerMTok: 100_000,
            outputMicroUsdPerMTok: 500_000,
            cachedInputMicroUsdPerMTok: 10_000,
          },
        },
        {
          ...capabilities,
          apiModelId: 'gpt-6.2-sol',
          displayName: 'GPT-6.2 Sol',
          tier: 'SMART',
          contextWindow: 1_050_000,
          maxOutputTokens: 128_000,
          status: 'ACTIVE',
          onPlatform: true,
          // Higher above 272,000 input tokens.
          price: {
            inputMicroUsdPerMTok: 2_000_000,
            outputMicroUsdPerMTok: 10_000_000,
            cachedInputMicroUsdPerMTok: 100_000,
          },
        },
      ],
    },
    {
      id: 'anthropic',
      name: 'Anthropic',
      adapter: 'ANTHROPIC',
      defaultBaseUrl: 'https://api.anthropic.com',
      platformEnabled: false,
      byokEnabled: true,
      models: [
        {
          ...capabilities,
          apiModelId: 'claude-haiku-5-5',
          displayName: 'Claude Haiku 5.5',
          tier: 'FAST',
          contextWindow: 1_000_000,
          maxOutputTokens: 128_000,
          status: 'ACTIVE',
          onPlatform: false,
          // Higher above 100,000 prompt tokens.
          price: {
            inputMicroUsdPerMTok: 100_000,
            outputMicroUsdPerMTok: 500_000,
            cachedInputMicroUsdPerMTok: 10_000,
          },
        },
        {
          ...capabilities,
          apiModelId: 'claude-sonnet-5-6',
          displayName: 'Claude Sonnet 5.6',
          tier: 'SMART',
          contextWindow: 1_000_000,
          maxOutputTokens: 128_000,
          status: 'ACTIVE',
          onPlatform: false,
          price: {
            inputMicroUsdPerMTok: 2_000_000,
            outputMicroUsdPerMTok: 10_000_000,
            cachedInputMicroUsdPerMTok: 100_000,
          },
        },
      ],
    },
    {
      id: 'google',
      name: 'Google',
      adapter: 'GOOGLE',
      defaultBaseUrl: 'https://generativelanguage.googleapis.com',
      platformEnabled: false,
      byokEnabled: true,
      models: [
        {
          ...capabilities,
          apiModelId: 'gemini-3.5-flash-lite',
          displayName: 'Gemini 3.5 Flash-Lite',
          tier: 'FAST',
          contextWindow: 1_048_576,
          maxOutputTokens: 65_536,
          status: 'ACTIVE',
          onPlatform: false,
          price: {
            inputMicroUsdPerMTok: 300_000,
            outputMicroUsdPerMTok: 2_500_000,
            cachedInputMicroUsdPerMTok: 30_000,
          },
        },
        {
          ...capabilities,
          apiModelId: 'gemini-4-carbon',
          displayName: 'Gemini Carbon',
          tier: 'SMART',
          contextWindow: 1_048_576,
          maxOutputTokens: 65_536,
          status: 'ACTIVE',
          onPlatform: false,
          price: {
            inputMicroUsdPerMTok: 4_000_000,
            outputMicroUsdPerMTok: 20_000_000,
            cachedInputMicroUsdPerMTok: 200_000,
          },
        },
      ],
    },
    {
      id: 'custom',
      name: 'Custom (OpenAI-compatible)',
      adapter: 'OPENAI_COMPATIBLE',
      defaultBaseUrl: null,
      platformEnabled: false,
      byokEnabled: true,
      // Users type the model name, so there is nothing to list or price.
      models: [],
    },
    {
      id: 'openrouter',
      name: 'OpenRouter',
      adapter: 'OPENAI_COMPATIBLE',
      defaultBaseUrl: 'https://openrouter.ai/api/v1',
      platformEnabled: true,
      byokEnabled: true,
      models: [
        {
          ...capabilities,
          apiModelId: 'openai/gpt-6-luna',
          displayName: 'GPT-6 Luna (OpenRouter)',
          tier: 'FAST',
          contextWindow: 1_050_000,
          maxOutputTokens: 128_000,
          status: 'ACTIVE',
          onPlatform: true,
          price: {
            inputMicroUsdPerMTok: 100_000,
            outputMicroUsdPerMTok: 500_000,
            cachedInputMicroUsdPerMTok: 10_000,
          },
        },
        {
          ...capabilities,
          apiModelId: 'openai/gpt-6.2-sol',
          displayName: 'GPT-6.2 Sol (OpenRouter)',
          tier: 'SMART',
          contextWindow: 1_050_000,
          maxOutputTokens: 128_000,
          status: 'ACTIVE',
          onPlatform: true,
          price: {
            inputMicroUsdPerMTok: 2_000_000,
            outputMicroUsdPerMTok: 10_000_000,
            cachedInputMicroUsdPerMTok: 100_000,
          },
        },
      ],
    },
  ],
  plans: [
    {
      id: 'free',
      name: 'Free',
      monthlyAiBudgetMicroUsd: 1_000_000n,
      aiRequestsPerMinute: 10,
    },
  ],
};
