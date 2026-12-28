import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { ValidatedUser } from './jwt.strategy';

/** A request that passed JwtAuthGuard. */
export interface AuthenticatedRequest extends Request {
  user: ValidatedUser;
}

/**
 * JWT authentication guard
 * Protects routes by validating JWT tokens from cookies
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    // Delegate to PassportStrategy (JwtStrategy)
    return super.canActivate(context);
  }

  handleRequest<TUser>(err: Error | null, user: TUser | false): TUser {
    // Handle authentication errors
    if (err || !user) {
      throw err || new UnauthorizedException('Invalid or expired token');
    }
    return user; // User object attached to request
  }
}
