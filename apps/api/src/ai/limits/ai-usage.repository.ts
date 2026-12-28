import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface MonthlyUsage {
  spentMicroUsd: bigint;
  budgetMicroUsd: bigint;
  requestCount: number;
}

/** What the app's keys have been used for. `AiRequestsRepository` adds to it. */
@Injectable()
export class AiUsageRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The user's spending in one month (YYYY-MM), and their plan's budget. */
  async findForUser(userId: string, period: string): Promise<MonthlyUsage> {
    const { plan, usagePeriods } = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { plan: true, usagePeriods: { where: { period } } },
    });
    const usage = usagePeriods.at(0); // none before the first call
    return {
      spentMicroUsd: usage?.platformSpentMicroUsd ?? 0n,
      budgetMicroUsd: plan.monthlyAiBudgetMicroUsd,
      requestCount: usage?.platformRequestCount ?? 0,
    };
  }

  /** What all users together spent on the app's keys since `start`. */
  async sumPlatformSpendSince(start: Date): Promise<number> {
    const { _sum } = await this.prisma.aiRequest.aggregate({
      where: { payer: 'PLATFORM', startedAt: { gte: start } },
      _sum: { costMicroUsd: true },
    });
    return _sum.costMicroUsd ?? 0;
  }
}
