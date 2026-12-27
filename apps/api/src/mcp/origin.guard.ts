import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { Environment } from '../config/env.validation';

/**
 * Only browsers send `Origin`. Refusing other sites stops a web page the user
 * has open from reaching an API on their own computer. Apps such as Claude Code
 * send none.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  canActivate(context: ExecutionContext): boolean {
    const { origin } = context.switchToHttp().getRequest<Request>().headers;
    if (
      origin !== undefined &&
      origin !== this.config.get('FRONTEND_URL', { infer: true })
    ) {
      throw new ForbiddenException('This origin is not allowed');
    }
    return true;
  }
}
