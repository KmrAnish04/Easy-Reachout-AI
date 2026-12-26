import { Injectable, Logger } from '@nestjs/common';
import { AiAdapter, AiErrorType } from '@prisma/client';
import { scrub } from '../crypto/scrub';
import { HostResolver } from './host-resolver';
import { ProviderHttp, ProviderResponse } from './provider-http';
import { assertSafeUrl, UnsafeUrlError } from './safe-url';

export type KeyCheckResult =
  | { outcome: 'ok'; httpStatus: number }
  | {
      /**
       * `invalid_key`: the provider rejected the key. `unsafe_url`: it was
       * never called. `unavailable`: nothing was learned about the key.
       */
      outcome: 'invalid_key' | 'unsafe_url' | 'unavailable';
      errorType: AiErrorType;
      httpStatus?: number;
      /** Safe to store and show: never includes the provider's response. */
      message: string;
    };

const LIST_MODELS: Record<
  AiAdapter,
  { path: string; headers: (apiKey: string) => Record<string, string> }
> = {
  OPENAI: { path: '/models', headers: bearer },
  OPENAI_COMPATIBLE: { path: '/models', headers: bearer },
  ANTHROPIC: {
    path: '/v1/models',
    headers: (apiKey) => ({
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    }),
  },
  GOOGLE: {
    path: '/v1beta/models',
    headers: (apiKey) => ({ 'x-goog-api-key': apiKey }),
  },
};

// Providers whose model list is public, so it can't test a key.
const KEY_CHECK_PATH: Record<string, string> = { openrouter: '/key' };

function bearer(apiKey: string): Record<string, string> {
  return { authorization: `Bearer ${apiKey}` };
}

/** Checks a key with the provider's list-models endpoint. Calls no model. */
@Injectable()
export class KeyVerifierService {
  private readonly logger = new Logger(KeyVerifierService.name);

  constructor(
    private readonly http: ProviderHttp,
    private readonly hosts: HostResolver,
  ) {}

  async check(
    adapter: AiAdapter,
    baseUrl: string,
    apiKey: string,
    providerId?: string,
  ): Promise<KeyCheckResult> {
    const { path: listPath, headers } = LIST_MODELS[adapter];
    const path = KEY_CHECK_PATH[providerId ?? ''] ?? listPath;
    let response: ProviderResponse;

    try {
      const url = await assertSafeUrl(baseUrl, this.hosts.resolve);
      url.pathname = url.pathname.replace(/\/+$/, '') + path;
      response = await this.http.get(url, headers(apiKey));
    } catch (error) {
      if (error instanceof UnsafeUrlError) {
        return {
          outcome: 'unsafe_url',
          errorType: 'BAD_REQUEST',
          message: error.message,
        };
      }
      this.logger.warn(`Key check failed: ${scrub(error, [apiKey])}`);
      const timedOut = (error as Error).name === 'AbortError';
      return {
        outcome: 'unavailable',
        errorType: timedOut ? 'TIMEOUT' : 'PROVIDER_ERROR',
        message: timedOut
          ? 'The provider did not answer in time'
          : 'Could not reach the provider',
      };
    }

    return this.interpret(adapter, response);
  }

  private interpret(
    adapter: AiAdapter,
    { status, body }: ProviderResponse,
  ): KeyCheckResult {
    if (status >= 200 && status < 300) {
      return { outcome: 'ok', httpStatus: status };
    }

    // Google answers a bad key with 400, not 401.
    const rejected =
      status === 401 ||
      status === 403 ||
      (adapter === 'GOOGLE' &&
        status === 400 &&
        body.includes('API_KEY_INVALID'));

    if (rejected) {
      return {
        outcome: 'invalid_key',
        errorType: 'AUTH',
        httpStatus: status,
        message: `The provider rejected the key (HTTP ${status})`,
      };
    }

    return {
      outcome: 'unavailable',
      errorType:
        status === 429
          ? 'RATE_LIMIT'
          : status >= 500
            ? 'PROVIDER_ERROR'
            : 'BAD_REQUEST',
      httpStatus: status,
      message: `The provider returned HTTP ${status}`,
    };
  }
}
