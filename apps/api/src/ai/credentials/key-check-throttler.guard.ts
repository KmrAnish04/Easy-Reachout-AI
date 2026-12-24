import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ValidatedUser } from '../../auth/jwt.strategy';

/**
 * Limits key checks per user, with one count shared by every route that uses
 * it. Goes after `JwtAuthGuard`, which sets `request.user`.
 */
@Injectable()
export class KeyCheckThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    return (req.user as ValidatedUser).id;
  }

  protected generateKey(_context: ExecutionContext, tracker: string): string {
    return `ai-key-check:${tracker}`;
  }
}
