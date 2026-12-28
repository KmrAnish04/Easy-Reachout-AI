import { Injectable } from '@nestjs/common';
import { AiRequest } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

type NewRequest = Pick<
  AiRequest,
  'payer' | 'userId' | 'credentialId' | 'providerId' | 'purpose' | 'startedAt'
> &
  // Key checks call no model.
  Partial<Pick<AiRequest, 'modelId' | 'customModelName' | 'attempt'>>;

export type RequestResult = Pick<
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

/** A cost to add to what a user spent on the app's keys. */
export interface UsageCharge {
  userId: string;
  period: string; // YYYY-MM
  costMicroUsd: number;
}

/** The log of calls to AI providers. Never holds prompt or response text. */
@Injectable()
export class AiRequestsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Adds a PENDING row and returns its id. */
  async start(data: NewRequest): Promise<string> {
    const { id } = await this.prisma.aiRequest.create({ data });
    return id;
  }

  /** The charge is saved together with the result, or not at all. */
  async finish(
    id: string,
    data: RequestResult,
    charge?: UsageCharge,
  ): Promise<void> {
    const update = this.prisma.aiRequest.update({ where: { id }, data });
    await this.prisma.$transaction([
      update,
      ...(charge ? [this.addCharge(charge)] : []),
    ]);
  }

  /** One `ON CONFLICT` statement, so charges at the same time all count. */
  private addCharge({ userId, period, costMicroUsd }: UsageCharge) {
    return this.prisma.aiUsagePeriod.upsert({
      where: { userId_period: { userId, period } },
      create: {
        userId,
        period,
        platformSpentMicroUsd: costMicroUsd,
        platformRequestCount: 1,
      },
      update: {
        platformSpentMicroUsd: { increment: costMicroUsd },
        platformRequestCount: { increment: 1 },
      },
    });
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
