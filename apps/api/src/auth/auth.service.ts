import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UserResponse } from '@easy-reachout-ai/shared';
import { Environment } from '../config/env.validation';
import { EmailTakenError, UsersRepository } from '../users/users.repository';
import { PasswordService } from './password.service';
import { SessionsRepository } from './sessions.repository';

/** How long a login lasts. The refresh token and its cookie expire with it. */
export const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * JWT payload structure
 */
export interface JwtPayload {
  sub: string; // User ID
  email: string; // User email
  sid?: string; // Session ID. Tokens made before sessions existed have none
  iat?: number; // Issued at timestamp
  exp?: number; // Expiration timestamp
}

/**
 * AuthService handles JWT token generation and validation
 * for user authentication and authorization
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService<Environment, true>,
    private readonly users: UsersRepository,
    private readonly sessions: SessionsRepository,
    private readonly passwordService: PasswordService,
  ) {}

  /**
   * Register a new user. The controller has already checked the input.
   * @param email - User email address
   * @param password - User password (plain text)
   * @returns User object with id and email
   * @throws ConflictException if email already exists
   */
  async register(email: string, password: string): Promise<UserResponse> {
    // Checked first to skip the slow hashing. `create` below has the final say.
    if (await this.users.findByEmail(email)) {
      throw new ConflictException('Email already registered');
    }

    // Hash password using PasswordService
    const passwordHash = await this.passwordService.hashPassword(password);

    // Create user record in database
    const user = await this.users
      .create({ email, passwordHash })
      .catch((error) => {
        throw error instanceof EmailTakenError
          ? new ConflictException('Email already registered')
          : error;
      });

    // Return user id and email (exclude password hash)
    return {
      id: user.id,
      email: user.email,
    };
  }

  /** Tells the API which day "today" is for the user. */
  setTimezone(userId: string, timezone: string): Promise<void> {
    return this.users.setTimezone(userId, timezone);
  }

  /**
   * Generate access token with 15-minute expiration
   * @param userId - User ID to include in token payload
   * @param email - User email to include in token payload
   * @param sessionId - Session the token belongs to
   * @returns Signed JWT access token
   */
  generateAccessToken(
    userId: string,
    email: string,
    sessionId: string,
  ): string {
    const payload: JwtPayload = {
      sub: userId,
      email,
      sid: sessionId,
    };

    return this.jwtService.sign(payload, {
      secret: this.config.get('JWT_SECRET', { infer: true }),
      expiresIn: '15m', // 15 minutes
    });
  }

  /**
   * Generate refresh token with 7-day expiration
   * @param userId - User ID to include in token payload
   * @param email - User email to include in token payload
   * @param sessionId - Session the token belongs to
   * @returns Signed JWT refresh token
   */
  generateRefreshToken(
    userId: string,
    email: string,
    sessionId: string,
  ): string {
    const payload: JwtPayload = {
      sub: userId,
      email,
      sid: sessionId,
    };

    return this.jwtService.sign(payload, {
      secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
      expiresIn: '7d', // 7 days
    });
  }

  /**
   * Validate refresh token and extract payload
   * @param token - Refresh token to validate
   * @returns Decoded JWT payload
   * @throws UnauthorizedException if token is invalid or expired
   */
  async validateRefreshToken(token: string): Promise<JwtPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
      });
      return payload;
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  /**
   * Exchange a refresh token for a new access token
   * @param refreshToken - Refresh token from the cookie
   * @returns Signed JWT access token
   * @throws UnauthorizedException if the token is invalid or its session ended
   */
  async refreshAccessToken(refreshToken: string): Promise<string> {
    const { sid } = await this.validateRefreshToken(refreshToken);
    const user = sid ? await this.sessions.findUser(sid) : null;
    if (!sid || !user) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    return this.generateAccessToken(user.id, user.email, sid);
  }

  /**
   * End the session a refresh token belongs to, so its tokens stop working.
   * Other devices stay signed in. An invalid token has no session to end.
   * @param refreshToken - Refresh token from the cookie
   */
  async logout(refreshToken: string): Promise<void> {
    const payload = await this.validateRefreshToken(refreshToken).catch(
      () => null,
    );
    if (payload?.sid) await this.sessions.end(payload.sid);
  }

  /**
   * Login user with email and password
   * @param email - User email address
   * @param password - User password (plain text)
   * @returns Object containing access token, refresh token, and user data
   * @throws UnauthorizedException if credentials are invalid
   */
  async login(
    email: string,
    password: string,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    user: UserResponse;
  }> {
    const user = await this.users.findByEmail(email);

    // Checked even without a user, so the time taken doesn't reveal whether
    // the email exists. The error is the same for the same reason.
    const isPasswordValid = await this.passwordService.verifyPassword(
      password,
      user?.passwordHash ?? null,
    );
    if (!user || !isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const sessionId = await this.sessions.start(
      user.id,
      new Date(Date.now() + SESSION_MS),
    );
    const accessToken = this.generateAccessToken(
      user.id,
      user.email,
      sessionId,
    );
    const refreshToken = this.generateRefreshToken(
      user.id,
      user.email,
      sessionId,
    );

    // Return tokens and user data
    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
      },
    };
  }
}
