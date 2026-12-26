import { Injectable } from '@nestjs/common';
import { minutes, ThrottlerGuard, ThrottlerRequest } from '@nestjs/throttler';

const WINDOW = minutes(15);
const LIMIT_PER_ADDRESS = 50;
const LIMIT_PER_ADDRESS_AND_EMAIL = 10;

/**
 * Slows down password guessing with two counts: one for guesses at a single
 * account, and a higher one for trying many accounts from one IP address.
 * Counting by email alone would let anyone lock someone else out.
 */
@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected async handleRequest(request: ThrottlerRequest): Promise<boolean> {
    const { req } = this.getRequestResponse(request.context);
    const address = await this.getTracker(req);
    // Guards run before validation, so the body can be anything.
    const { email } = (req.body ?? {}) as { email?: unknown };
    // Emails match in any case, so a new spelling must not be a new count.
    const account = typeof email === 'string' ? email.toLowerCase() : '';

    const count = (limit: number, tracker: string) =>
      super.handleRequest({
        ...request,
        limit,
        ttl: WINDOW,
        blockDuration: WINDOW,
        getTracker: () => tracker,
      });

    await count(LIMIT_PER_ADDRESS, address);
    return count(LIMIT_PER_ADDRESS_AND_EMAIL, `${address} ${account}`);
  }
}
