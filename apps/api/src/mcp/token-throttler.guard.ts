import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { TokenRequest } from '../access-tokens/access-token.guard';

/** Counts requests per access token. Must come after AccessTokenGuard. */
@Injectable()
export class TokenThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: TokenRequest): Promise<string> {
    return Promise.resolve(req.access.tokenId);
  }
}
