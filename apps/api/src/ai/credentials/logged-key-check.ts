import { AiPayer, AiProvider, PrismaClient } from '@prisma/client';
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

/** Runs a key check and records it in `ai_requests`. */
export async function loggedKeyCheck(
  prisma: PrismaClient,
  verifier: KeyVerifierService,
  { provider, baseUrl, apiKey, ...owner }: KeyToCheck,
): Promise<{ result: KeyCheckResult; requestId: string }> {
  const started = Date.now();
  const { id: requestId } = await prisma.aiRequest.create({
    data: {
      ...owner,
      providerId: provider.id,
      purpose: 'key_check',
      startedAt: new Date(started),
    },
  });

  const result = await verifier.check(
    provider.adapter,
    baseUrl,
    apiKey,
    provider.id,
  );

  await prisma.aiRequest.update({
    where: { id: requestId },
    data: {
      status: result.outcome === 'ok' ? 'SUCCEEDED' : 'FAILED',
      errorType: result.outcome === 'ok' ? null : result.errorType,
      httpStatus: result.httpStatus ?? null,
      latencyMs: Date.now() - started,
      finishedAt: new Date(),
    },
  });

  return { result, requestId };
}
