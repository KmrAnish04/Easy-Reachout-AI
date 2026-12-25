import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { AiRequestsRepository } from './ai-requests.repository';

export const STALE_AFTER_MS = 10 * 60 * 1000;
export const REAP_EVERY_MS = 5 * 60 * 1000;

/** Closes requests left PENDING, such as when the API stopped mid-call. */
@Injectable()
export class AiRequestsReaper implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AiRequestsReaper.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly requests: AiRequestsRepository) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      this.reap().catch((error) => this.logger.error('Reaping failed', error));
    }, REAP_EVERY_MS);
    this.timer.unref(); // must not keep the process running by itself
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async reap(): Promise<void> {
    const count = await this.requests.failPendingBefore(
      new Date(Date.now() - STALE_AFTER_MS),
    );
    if (count) this.logger.warn(`Closed ${count} unfinished AI requests`);
  }
}
