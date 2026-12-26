import type { BaseMessageLike } from '@langchain/core/messages';
import { AIMessage } from '@langchain/core/messages';
import { toJsonSchema } from '@langchain/core/utils/json_schema';
import { Injectable, Logger } from '@nestjs/common';
import { AiCredential } from '@prisma/client';
import { setTimeout as sleep } from 'timers/promises';
import type { ZodType, ZodTypeDef } from 'zod';
import { adapters } from '../adapters';
import { ProviderFetch } from '../adapters/provider-fetch';
import { KeyVaultService } from '../crypto/key-vault.service';
import { scrub } from '../crypto/scrub';
import { AiLimitsService } from '../limits/ai-limits.service';
import { periodOf } from '../limits/period';
import {
  AiRequestsRepository,
  RequestResult,
  UsageCharge,
} from '../requests/ai-requests.repository';
import {
  AiResolveError,
  AiResolver,
  ResolvedAi,
  ResolveOptions,
} from '../resolver/ai-resolver';
import { computeCostMicroUsd, readUsage, TokenUsage } from './call-cost';
import { AiCallError, toCallError } from './call-error';

export const ATTEMPT_TIMEOUT_MS = 60_000;
export const MAX_ATTEMPTS = 3;
const BACKOFF_MS = 1_000;
const MAX_LOGGED_ERROR = 300;

/**
 * About what a model can write before the timeout. OpenRouter wants credit for
 * the whole limit up front, and Anthropic's SDK refuses much higher ones.
 */
const DEFAULT_MAX_OUTPUT_TOKENS = 16_000;

export interface AiCall extends ResolveOptions {
  userId: string;
  /** What the call is for, such as an agent's name. Stored with the call. */
  purpose: string;
  messages: BaseMessageLike[];
  /** Includes the model's thinking, so leave room for that. */
  maxOutputTokens?: number;
}

/** One try at the model. `output` is undefined if it can't be used. */
type RunModel<T> = (
  signal: AbortSignal,
) => Promise<{ message: AIMessage; output: T | undefined }>;

/**
 * The only code that calls a model. Every attempt is recorded in
 * `ai_requests`, without its prompt or response.
 */
@Injectable()
export class AiGateway {
  private readonly logger = new Logger(AiGateway.name);

  constructor(
    private readonly resolver: AiResolver,
    private readonly limits: AiLimitsService,
    private readonly vault: KeyVaultService,
    private readonly requests: AiRequestsRepository,
    private readonly http: ProviderFetch,
  ) {}

  /**
   * Returns the model's text or, given a schema, its parsed answer. Throws an
   * `AiResolveError` if there's nothing to run on, or an `AiCallError`.
   *
   * OpenAI needs every field of the schema to be required, so use
   * `.nullable()`, not `.optional()`.
   */
  async invoke<T>(
    call: AiCall & { schema: ZodType<T, ZodTypeDef, unknown> },
  ): Promise<T>;
  async invoke(call: AiCall): Promise<string>;
  async invoke<T>(
    call: AiCall & { schema?: ZodType<T, ZodTypeDef, unknown> },
  ): Promise<T | string> {
    const { userId, tier, schema, needs = [] } = call;
    const target = await this.resolver.resolve(userId, {
      tier,
      needs: schema ? [...needs, 'structuredOutput'] : needs,
    });
    if (
      target.payer === 'PLATFORM' &&
      !(await this.limits.hasBudgetLeft(userId))
    ) {
      throw new AiCallError('LIMIT_REACHED');
    }
    const apiKey = this.decryptKey(target.credential);
    const run = this.prepare(target, apiKey, call, schema);

    for (let attempt = 1; ; attempt++) {
      try {
        return await this.attempt(call, target, apiKey, attempt, run);
      } catch (error) {
        if (attempt === MAX_ATTEMPTS || !canRetry(error)) throw error;
        // 1s, then 2s, plus up to half as much again so that calls spread out.
        const wait = BACKOFF_MS * 2 ** (attempt - 1);
        await sleep(wait * (1 + Math.random() / 2));
      }
    }
  }

  private prepare<T>(
    { credential, provider, model }: ResolvedAi,
    apiKey: string,
    { messages, maxOutputTokens }: AiCall,
    schema?: ZodType<T, ZodTypeDef, unknown>,
  ): RunModel<T | string> {
    const baseUrl = credential.baseUrl ?? provider.defaultBaseUrl;
    if (!baseUrl) throw new Error(`Provider ${provider.id} has no base URL`);

    // A custom endpoint's limit is unknown, and too high a number can fail.
    const defaultLimit =
      model.entry &&
      Math.min(DEFAULT_MAX_OUTPUT_TOKENS, model.entry.maxOutputTokens);

    const adapter = adapters[provider.adapter];
    const chat = adapter.create({
      apiKey,
      model: model.name,
      baseUrl,
      maxOutputTokens: maxOutputTokens ?? defaultLimit ?? undefined,
      fetch: this.http.fetch,
    });

    if (!schema) {
      return async (signal) => {
        const message = await chat.invoke(messages, { signal });
        return { message, output: message.text || undefined };
      };
    }

    // Given the Zod schema itself, the OpenAI SDK would throw on a mismatch and
    // the token counts would be lost. So it gets JSON Schema, and Zod runs here.
    const structured = chat.withStructuredOutput(toJsonSchema(schema), {
      ...adapter.structuredOutput,
      includeRaw: true,
    });
    return async (signal) => {
      const { raw, parsed } = await structured.invoke(messages, { signal });
      return {
        message: raw as AIMessage,
        output: schema.safeParse(parsed).data,
      };
    };
  }

  private async attempt<T>(
    { userId, purpose }: AiCall,
    { credential, provider, model, payer }: ResolvedAi,
    apiKey: string,
    attempt: number,
    run: RunModel<T>,
  ): Promise<T> {
    const startedAt = new Date();
    const requestId = await this.requests.start({
      userId,
      credentialId: credential.id,
      payer,
      providerId: provider.id,
      modelId: model.entry?.id ?? null,
      customModelName: model.entry ? null : model.name,
      purpose,
      attempt,
      startedAt,
    });

    const signal = AbortSignal.timeout(ATTEMPT_TIMEOUT_MS);
    let usage: TokenUsage | null = null;
    let failure: AiCallError | null = null;
    try {
      const { message, output } = await run(signal);
      usage = readUsage(message.usage_metadata);
      if (output === undefined) throw new AiCallError('BAD_OUTPUT');
      return output;
    } catch (error) {
      failure = toCallError(error, provider.adapter, signal.aborted);
      this.logFailure(requestId, failure, error, apiKey);
      throw failure;
    } finally {
      const price = model.entry?.price;
      const finishedAt = new Date();
      const cost = usage && price ? computeCostMicroUsd(usage, price) : null;
      const result: RequestResult = {
        status: failure ? 'FAILED' : 'SUCCEEDED',
        errorType: failure?.errorType ?? null,
        httpStatus: failure ? failure.httpStatus : 200,
        inputTokens: usage?.inputTokens ?? null,
        outputTokens: usage?.outputTokens ?? null,
        cachedInputTokens: usage?.cachedInputTokens ?? null,
        costMicroUsd: cost,
        priceId: usage && price ? price.id : null,
        latencyMs: finishedAt.getTime() - startedAt.getTime(),
        finishedAt,
      };
      // Without token counts, such as after a timeout, nothing is charged.
      const charge =
        payer === 'PLATFORM' && cost !== null
          ? { userId, period: periodOf(startedAt), costMicroUsd: cost }
          : undefined;
      await this.record(requestId, result, charge);
    }
  }

  /** A failed write must not lose an answer that's already paid for. */
  private async record(
    requestId: string,
    result: RequestResult,
    charge?: UsageCharge,
  ): Promise<void> {
    try {
      await this.requests.finish(requestId, result, charge);
    } catch (error) {
      this.logger.error(`Could not record request ${requestId}`, error);
    }
  }

  private logFailure(
    requestId: string,
    { errorType, httpStatus }: AiCallError,
    error: unknown,
    apiKey: string,
  ): void {
    // These errors can quote the response, which must not be logged.
    const detail =
      errorType === 'BAD_OUTPUT'
        ? ''
        : `: ${scrub((error as Error)?.message ?? error, [apiKey]).slice(0, MAX_LOGGED_ERROR)}`;
    this.logger.warn(
      `Request ${requestId} failed with ${errorType} (HTTP ${httpStatus ?? '-'})${detail}`,
    );
  }

  private decryptKey(credential: AiCredential): string {
    const { encryptedKey, iv, authTag, keyVersion } = credential;
    // The resolver only returns working keys, and those are always stored.
    if (!encryptedKey || !iv || !authTag) throw new AiResolveError('NO_KEY');
    return this.vault.decrypt({ encryptedKey, iv, authTag, keyVersion });
  }
}

function canRetry(error: unknown): boolean {
  return (
    error instanceof AiCallError &&
    (error.errorType === 'RATE_LIMIT' || error.errorType === 'TIMEOUT')
  );
}
