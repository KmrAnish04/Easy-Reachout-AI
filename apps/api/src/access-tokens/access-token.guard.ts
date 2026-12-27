import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AccessTokensService, TokenAccess } from './access-tokens.service';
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

  constructor(private readonly tokens: AccessTokensService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<TokenRequest>();

    const token = readBearerToken(request.headers.authorization);
    const access = token && (await this.tokens.authenticate(token));
    if (!access) {
      this.logger.warn(
        `Rejected ${token ? 'an access token' : 'a call without a token'} from ${request.ip}`,
      );
      http.getResponse<Response>().setHeader('WWW-Authenticate', 'Bearer');
      // One answer for every reason, so it can't be used to test tokens.
      throw new UnauthorizedException('Invalid or expired access token');
    }

    request.access = access;
    return true;
  }
}
