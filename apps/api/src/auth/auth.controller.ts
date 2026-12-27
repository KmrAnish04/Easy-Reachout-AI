import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import { hours, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Request, Response } from 'express';
import {
  LoginInput,
  loginSchema,
  RegisterInput,
  registerSchema,
  UpdateMeInput,
  updateMeSchema,
  UserResponse,
} from '@easy-reachout-ai/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AuthService, SESSION_MS } from './auth.service';
import { AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard';
import { LoginThrottlerGuard } from './login-throttler.guard';

const cookieOptions = {
  httpOnly: true, // Prevent JavaScript access (XSS protection)
  secure: true, // HTTPS only
  sameSite: 'strict', // CSRF protection
  path: '/',
} as const;

/**
 * AuthController handles authentication endpoints
 * Implements registration, login, logout, and token refresh
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Register a new user
   * POST /auth/register
   * @param body - Registration data (email, password)
   * @returns User object with id and email
   * @throws 400 Bad Request if validation fails
   * @throws 409 Conflict if email already exists
   * @throws 429 Too Many Requests after 20 tries an hour from one IP address
   */
  @Post('register')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: hours(1) } })
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
  ): Promise<UserResponse> {
    return await this.authService.register(body.email, body.password);
  }

  /**
   * Login user with email and password
   * POST /auth/login
   * Sets HttpOnly cookies: accessToken (15 min), refreshToken (7 days)
   * @param body - Login credentials (email, password)
   * @param response - Express response object for setting cookies
   * @returns User object with id and email
   * @throws 401 Unauthorized if credentials are invalid
   * @throws 429 Too Many Requests, see LoginThrottlerGuard
   */
  @Post('login')
  @UseGuards(LoginThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserResponse> {
    const { accessToken, refreshToken, user } = await this.authService.login(
      body.email,
      body.password,
    );

    this.setAccessTokenCookie(response, accessToken);
    response.cookie('refreshToken', refreshToken, {
      ...cookieOptions,
      maxAge: SESSION_MS,
    });

    return user;
  }

  /**
   * Logout user by ending the session and clearing authentication cookies
   * POST /auth/logout
   * @param request - Express request with cookies
   * @param response - Express response object for clearing cookies
   */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    // Cleared first, so the browser is signed out even if the rest fails
    response.clearCookie('accessToken', { path: '/' });
    response.clearCookie('refreshToken', { path: '/' });

    const refreshToken = request.cookies?.refreshToken as string | undefined;
    if (refreshToken) await this.authService.logout(refreshToken);
  }

  /**
   * Get current authenticated user
   * GET /auth/me
   * Requires valid access token in cookie
   * @param request - Express request with authenticated user
   * @returns User object with id and email
   * @throws 401 Unauthorized if token is missing/invalid/expired
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  getCurrentUser(@Req() request: AuthenticatedRequest): UserResponse {
    return {
      id: request.user.id,
      email: request.user.email,
    };
  }

  /**
   * Save the browser's timezone
   * PATCH /auth/me
   * @throws 400 Bad Request if there is no such timezone
   */
  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  updateCurrentUser(
    @Req() request: AuthenticatedRequest,
    @Body(new ZodValidationPipe(updateMeSchema)) body: UpdateMeInput,
  ): Promise<void> {
    return this.authService.setTimezone(request.user.id, body.timezone);
  }

  /**
   * Refresh access token using refresh token
   * POST /auth/refresh
   * Reads refresh token from cookie and generates new access token
   * @param request - Express request with cookies
   * @param response - Express response for setting new access token cookie
   * @throws 401 Unauthorized if refresh token is missing/invalid/expired
   */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const refreshToken = request.cookies?.refreshToken as string | undefined;

    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token missing');
    }

    this.setAccessTokenCookie(
      response,
      await this.authService.refreshAccessToken(refreshToken),
    );
  }

  private setAccessTokenCookie(response: Response, token: string): void {
    response.cookie('accessToken', token, {
      ...cookieOptions,
      maxAge: 15 * 60 * 1000, // 15 minutes, like the token itself
    });
  }
}
