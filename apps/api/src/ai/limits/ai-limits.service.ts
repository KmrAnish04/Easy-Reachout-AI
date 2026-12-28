import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiUsage } from '@easy-reachout-ai/shared';
import { Environment } from '../../config/env.validation';
import { AiUsageRepository } from './ai-usage.repository';
import { periodOf, startOfDay } from './period';

export const SPEND_CACHE_MS = 60_000;
const MICRO_USD = 1_000_000;

/** Limits on calls that the app pays for. Users' own keys have none. */
@Injectable()
export class AiLimitsService {
  private readonly logger = new Logger(AiLimitsService.name);
  private todaysSpend?: { day: number; microUsd: number; readAt: number };

  constructor(
    private readonly usage: AiUsageRepository,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  /** False when the app's AI is switched off or spent its cap for today. */
  async isPlatformAvailable(): Promise<boolean> {
    if (!this.config.get('PLATFORM_AI_ENABLED', { infer: true })) return false;
    const cap = this.config.get('PLATFORM_AI_DAILY_CAP_USD', { infer: true });
    return (await this.getTodaysSpend()) < cap * MICRO_USD;
  }

  /**
   * Calls already running aren't counted yet, so a user can go over the budget
   * by what those cost.
   */
  async hasBudgetLeft(userId: string): Promise<boolean> {
    const { spentMicroUsd, budgetMicroUsd } = await this.usage.findForUser(
      userId,
      periodOf(new Date()),
    );
    return spentMicroUsd < budgetMicroUsd;
  }

  async getUsage(userId: string): Promise<AiUsage> {
    const period = periodOf(new Date());
    const usage = await this.usage.findForUser(userId, period);
    return {
      period,
      spentMicroUsd: Number(usage.spentMicroUsd),
      budgetMicroUsd: Number(usage.budgetMicroUsd),
      requestCount: usage.requestCount,
    };
  }

  /** In micro-USD, and up to a minute old. */
  private async getTodaysSpend(): Promise<number> {
    const now = new Date();
    const start = startOfDay(now);
    const saved = this.todaysSpend;
    if (
      saved?.day === start.getTime() &&
      now.getTime() - saved.readAt < SPEND_CACHE_MS
    ) {
      return saved.microUsd;
    }

    const microUsd = await this.usage.sumPlatformSpendSince(start);
    this.todaysSpend = {
      day: start.getTime(),
      microUsd,
      readAt: now.getTime(),
    };
    const cap = this.config.get('PLATFORM_AI_DAILY_CAP_USD', { infer: true });
    if (microUsd >= cap * MICRO_USD) {
      this.logger.warn(`The app's AI reached its daily cap of $${cap}`);
    }
    return microUsd;
  }
}
