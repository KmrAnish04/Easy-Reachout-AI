import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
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
    private readonly prismaService: PrismaService,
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
   * Validate JWT payload and fetch user from database
   * Called automatically by Passport after JWT signature is verified
   * @param payload - Decoded JWT payload
   * @returns User object to be attached to request.user
   * @throws UnauthorizedException if user not found or token invalid
   */
  async validate(payload: JwtPayload): Promise<ValidatedUser> {
    // Fetch user from database to ensure it still exists
    const user = await this.prismaService.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Return user object (attached to request.user by Passport)
    return {
      id: user.id,
      email: user.email,
    };
  }
}
