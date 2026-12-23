import {
  Injectable,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';

/**
 * JWT payload structure
 */
export interface JwtPayload {
  sub: string; // User ID
  email: string; // User email
  iat?: number; // Issued at timestamp
  exp?: number; // Expiration timestamp
}

/**
 * User response DTO (excludes sensitive fields)
 */
export interface UserResponse {
  id: string;
  email: string;
}

/**
 * AuthService handles JWT token generation and validation
 * for user authentication and authorization
 */
@Injectable()
export class AuthService {
  // RFC 5322 compliant email regex
  private readonly emailRegex =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  /**
   * Register a new user
   * @param email - User email address
   * @param password - User password (plain text)
   * @returns User object with id and email
   * @throws BadRequestException if email format is invalid or password is too short
   * @throws ConflictException if email already exists
   */
  async register(email: string, password: string): Promise<UserResponse> {
    // Validate email format using RFC 5322 regex
    if (!this.emailRegex.test(email)) {
      throw new BadRequestException('Invalid email format');
    }

    // Validate password length (minimum 8 characters)
    if (password.length < 8) {
      throw new BadRequestException(
        'Password must be at least 8 characters',
      );
    }

    // Check for existing user by email (case-insensitive)
    // Prisma with @db.Citext handles case-insensitive comparison automatically
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    // Hash password using PasswordService
    const passwordHash = await this.passwordService.hashPassword(password);

    // Create user record in database
    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
      },
    });

    // Return user id and email (exclude password hash)
    return {
      id: user.id,
      email: user.email,
    };
  }

  /**
   * Generate access token with 15-minute expiration
   * @param userId - User ID to include in token payload
   * @param email - User email to include in token payload
   * @returns Signed JWT access token
   */
  generateAccessToken(userId: string, email: string): string {
    const payload: JwtPayload = {
      sub: userId,
      email,
    };

    return this.jwtService.sign(payload, {
      secret: this.configService.get<string>('JWT_SECRET'),
      expiresIn: '15m', // 15 minutes
    });
  }

  /**
   * Generate refresh token with 7-day expiration
   * @param userId - User ID to include in token payload
   * @param email - User email to include in token payload
   * @returns Signed JWT refresh token
   */
  generateRefreshToken(userId: string, email: string): string {
    const payload: JwtPayload = {
      sub: userId,
      email,
    };

    return this.jwtService.sign(payload, {
      secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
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
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });
      return payload;
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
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
    // Find user by email (case-insensitive via Citext)
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    // Return generic error if user not found (don't reveal if email exists)
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Verify password using PasswordService
    const isPasswordValid = await this.passwordService.verifyPassword(
      password,
      user.passwordHash,
    );

    // Return generic error if password is incorrect (don't reveal if email exists)
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Generate access and refresh tokens on success
    const accessToken = this.generateAccessToken(user.id, user.email);
    const refreshToken = this.generateRefreshToken(user.id, user.email);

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
