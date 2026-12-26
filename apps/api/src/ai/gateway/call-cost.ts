import type { UsageMetadata } from '@langchain/core/messages';
import type { AiModelPrice } from '@prisma/client';

export interface TokenUsage {
  /** Includes the cached tokens. */
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
}

export type TokenPrice = Pick<
  AiModelPrice,
  | 'inputMicroUsdPerMTok'
  | 'outputMicroUsdPerMTok'
  | 'cachedInputMicroUsdPerMTok'
>;

const TOKENS_PER_MTOK = 1_000_000n;
const MAX_INT = 2 ** 31 - 1; // of the database columns

/** Null if the provider reported no usage, or numbers that make no sense. */
export function readUsage(metadata?: UsageMetadata): TokenUsage | null {
  if (!metadata) return null;
  const { input_tokens, output_tokens, total_tokens } = metadata;
  const usage = {
    inputTokens: input_tokens,
    // Google leaves thinking tokens, which it charges for, out of the output
    // count but not out of the total.
    outputTokens: Math.max(output_tokens, (total_tokens ?? 0) - input_tokens),
    cachedInputTokens: metadata.input_token_details?.cache_read ?? 0,
  };

  const valid =
    Object.values(usage).every(
      (n) => Number.isInteger(n) && n >= 0 && n <= MAX_INT,
    ) && usage.cachedInputTokens <= usage.inputTokens;
  return valid ? usage : null;
}

/** The price of a call in micro-USD, rounded up. */
export function computeCostMicroUsd(
  { inputTokens, outputTokens, cachedInputTokens }: TokenUsage,
  price: TokenPrice,
): number {
  const total =
    BigInt(inputTokens - cachedInputTokens) *
      BigInt(price.inputMicroUsdPerMTok) +
    BigInt(cachedInputTokens) * BigInt(price.cachedInputMicroUsdPerMTok) +
    BigInt(outputTokens) * BigInt(price.outputMicroUsdPerMTok);
  return Number((total + TOKENS_PER_MTOK - 1n) / TOKENS_PER_MTOK);
}
