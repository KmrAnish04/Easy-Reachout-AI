import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AccessTokensService, TokenAccess } from './access-tokens.service';
import { RejectedCalls } from './rejected-calls';
import { readBearerToken } from './token-secret';

/** A request that passed AccessTokenGuard. */
export interface TokenRequest extends Request {
  access: TokenAccess;
}

/**
 * Turns `Authorization: Bearer …` into a user and permissions. Only for /mcp:
 * every other route uses JwtAuthGuard, which doesn't read this header. OAuth
 * tokens can be accepted here later.
 *
 * It sets `request.access`, not `request.user`, so code written for a normal
 * login can't take a token for one.
 */
@Injectable()
export class AccessTokenGuard implements CanActivate {
  private readonly logger = new Logger(AccessTokenGuard.name);

  constructor(
    private readonly tokens: AccessTokensService,
    private readonly rejected: RejectedCalls,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<TokenRequest>();
    const address = request.ip ?? '';

    // Before the lookup, so a flood of bad tokens doesn't reach the database.
    if (this.rejected.isBlocked(address)) {
      http
        .getResponse<Response>()
        .setHeader('Retry-After', this.rejected.secondsLeft());
      throw new HttpException(
        'Too many calls with an invalid access token. Try again in a minute.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const token = readBearerToken(request.headers.authorization);
    const access = token && (await this.tokens.authenticate(token));
    if (!access) {
      this.rejected.add(address);
      this.logger.warn(
        `Rejected ${token ? 'an access token' : 'a call without a token'} from ${address}`,
      );
      http.getResponse<Response>().setHeader('WWW-Authenticate', 'Bearer');
      // One answer for every reason, so it can't be used to test tokens.
      throw new UnauthorizedException('Invalid or expired access token');
    }

    request.access = access;
    return true;
  }
}
