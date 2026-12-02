import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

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

  handleRequest(err: any, user: any) {
    // Handle authentication errors
    if (err || !user) {
      throw err || new UnauthorizedException('Invalid or expired token');
    }
    return user; // User object attached to request
  }
}
