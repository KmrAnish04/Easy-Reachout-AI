import { Injectable } from '@nestjs/common';
import { AiRequest } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

type NewRequest = Pick<
  AiRequest,
  'payer' | 'userId' | 'credentialId' | 'providerId' | 'purpose' | 'startedAt'
> &
  // Key checks call no model.
  Partial<Pick<AiRequest, 'modelId' | 'customModelName' | 'attempt'>>;

type RequestResult = Pick<
  AiRequest,
  'status' | 'errorType' | 'httpStatus' | 'latencyMs' | 'finishedAt'
> &
  Partial<
    Pick<
      AiRequest,
      | 'inputTokens'
      | 'outputTokens'
      | 'cachedInputTokens'
      | 'costMicroUsd'
      | 'priceId'
    >
  >;

/** The log of calls to AI providers. Never holds prompt or response text. */
@Injectable()
export class AiRequestsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Adds a PENDING row and returns its id. */
  async start(data: NewRequest): Promise<string> {
    const { id } = await this.prisma.aiRequest.create({ data });
    return id;
  }

  async finish(id: string, data: RequestResult): Promise<void> {
    await this.prisma.aiRequest.update({ where: { id }, data });
  }

  /** Fails requests that started before `cutoff` and never finished. */
  async failPendingBefore(cutoff: Date): Promise<number> {
    const { count } = await this.prisma.aiRequest.updateMany({
      where: { status: 'PENDING', startedAt: { lt: cutoff } },
      data: {
        status: 'FAILED',
        errorType: 'UNKNOWN',
        finishedAt: new Date(),
      },
    });
    return count;
  }
}
