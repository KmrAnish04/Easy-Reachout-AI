import { Injectable } from '@nestjs/common';
import { AiPayer, AiProvider } from '@prisma/client';
import { AiRequestsRepository } from '../requests/ai-requests.repository';
import { KeyCheckResult, KeyVerifierService } from './key-verifier.service';

export interface KeyToCheck {
  payer: AiPayer;
  userId: string | null;
  /** Null when the key isn't saved yet. */
  credentialId: string | null;
  provider: AiProvider;
  baseUrl: string;
  apiKey: string;
}

/** Runs key checks and records each one in `ai_requests`. */
@Injectable()
export class KeyCheckService {
  constructor(
    private readonly requests: AiRequestsRepository,
    private readonly verifier: KeyVerifierService,
  ) {}

  async check({
    provider,
    baseUrl,
    apiKey,
    ...owner
  }: KeyToCheck): Promise<{ result: KeyCheckResult; requestId: string }> {
    const startedAt = new Date();
    const requestId = await this.requests.start({
      ...owner,
      providerId: provider.id,
      purpose: 'key_check',
      startedAt,
    });

    const result = await this.verifier.check(
      provider.adapter,
      baseUrl,
      apiKey,
      provider.id,
    );

    const finishedAt = new Date();
    await this.requests.finish(requestId, {
      status: result.outcome === 'ok' ? 'SUCCEEDED' : 'FAILED',
      errorType: result.outcome === 'ok' ? null : result.errorType,
      httpStatus: result.httpStatus ?? null,
      latencyMs: finishedAt.getTime() - startedAt.getTime(),
      finishedAt,
    });

    return { result, requestId };
  }
}
