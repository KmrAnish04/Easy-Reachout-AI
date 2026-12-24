import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { SessionsRepository } from './sessions.repository';
import { JwtPayload } from './auth.service';

/**
 * User object returned by JwtStrategy.validate()
 * This is attached to request.user by Passport
 */
export interface ValidatedUser {
  id: string;
  email: string;
}

/**
 * JWT authentication strategy for Passport
 * Extracts JWT from httpOnly cookies and validates against database
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly sessions: SessionsRepository,
  ) {
    const jwtSecret = configService.get<string>('JWT_SECRET');
    if (!jwtSecret) {
      throw new Error('JWT_SECRET is not defined in environment variables');
    }

    super({
      // Extract JWT from httpOnly cookie
      jwtFromRequest: (req: Request) => {
        // Extract JWT from accessToken cookie
        const token = req?.cookies?.accessToken as string | undefined;
        return token || null;
      },
      ignoreExpiration: false, // Reject expired tokens
      secretOrKey: jwtSecret,
    });
  }

  /**
   * Check that the token's session hasn't ended, and fetch its user
   * Called automatically by Passport after JWT signature is verified
   * @param payload - Decoded JWT payload
   * @returns User object to be attached to request.user
   * @throws UnauthorizedException if the session has ended or its user is gone
   */
  async validate(payload: JwtPayload): Promise<ValidatedUser> {
    const user = payload.sid ? await this.sessions.findUser(payload.sid) : null;

    if (!user) {
      throw new UnauthorizedException('Session has ended');
    }

    // Return user object (attached to request.user by Passport)
    return {
      id: user.id,
      email: user.email,
    };
  }
}
