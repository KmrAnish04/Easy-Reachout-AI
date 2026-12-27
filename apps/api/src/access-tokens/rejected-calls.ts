import { Injectable } from '@nestjs/common';

export const REJECTED_PER_MINUTE = 30;
const MINUTE_MS = 60 * 1000;

/**
 * Counts calls with a bad token per IP address. Only those count, so an agent
 * with a valid token is never slowed down by its own work. Kept in memory, like
 * the other limits: per API instance, reset on restart.
 */
@Injectable()
export class RejectedCalls {
  private readonly counts = new Map<string, number>();
  private windowEnd = 0;

  isBlocked(address: string): boolean {
    this.startWindow();
    return (this.counts.get(address) ?? 0) >= REJECTED_PER_MINUTE;
  }

  add(address: string): void {
    this.startWindow();
    this.counts.set(address, (this.counts.get(address) ?? 0) + 1);
  }

  secondsLeft(): number {
    return Math.max(1, Math.ceil((this.windowEnd - Date.now()) / 1000));
  }

  /** One window for every address, so old ones never pile up. */
  private startWindow() {
    if (Date.now() < this.windowEnd) return;
    this.counts.clear();
    this.windowEnd = Date.now() + MINUTE_MS;
  }
}
