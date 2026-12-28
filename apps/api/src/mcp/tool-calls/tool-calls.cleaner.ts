import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ToolCallsRepository } from './tool-calls.repository';

const HOUR_MS = 60 * 60 * 1000;
export const KEEP_MS = 30 * 24 * HOUR_MS;

/** Deletes saved tool calls after 30 days. */
@Injectable()
export class ToolCallsCleaner implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ToolCallsCleaner.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly calls: ToolCallsRepository) {}

  onModuleInit() {
    const clean = () => {
      this.clean().catch((error) =>
        this.logger.error('Cleaning up failed', error),
      );
    };
    clean(); // the API may never stay up for an hour
    this.timer = setInterval(clean, HOUR_MS);
    this.timer.unref(); // must not keep the process running by itself
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async clean(): Promise<void> {
    const count = await this.calls.deleteBefore(new Date(Date.now() - KEEP_MS));
    if (count) this.logger.log(`Deleted ${count} old tool calls`);
  }
}
