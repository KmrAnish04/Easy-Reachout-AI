import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService, UserResponse } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ValidatedUser } from './jwt.strategy';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

/**
 * Request interface with authenticated user
 */
interface AuthenticatedRequest extends Request {
  user: ValidatedUser;
}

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
   * @param dto - Registration data (email, password)
   * @returns User object with id and email
   * @throws 400 Bad Request if validation fails
   * @throws 409 Conflict if email already exists
   */
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterDto): Promise<UserResponse> {
    return await this.authService.register(dto.email, dto.password);
  }

  /**
   * Login user with email and password
   * POST /auth/login
   * Sets HttpOnly cookies: accessToken (15 min), refreshToken (7 days)
   * @param dto - Login credentials (email, password)
   * @param response - Express response object for setting cookies
   * @returns User object with id and email
   * @throws 401 Unauthorized if credentials are invalid
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserResponse> {
    const { accessToken, refreshToken, user } = await this.authService.login(
      dto.email,
      dto.password,
    );

    // Cookie configuration for security
    const cookieOptions = {
      httpOnly: true, // Prevent JavaScript access (XSS protection)
      secure: true, // HTTPS only
      sameSite: 'strict' as const, // CSRF protection
      path: '/',
    };

    // Set access token cookie with 15-minute expiration
    response.cookie('accessToken', accessToken, {
      ...cookieOptions,
      maxAge: 15 * 60 * 1000, // 15 minutes in milliseconds
    });

    // Set refresh token cookie with 7-day expiration
    response.cookie('refreshToken', refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
    });

    return user;
  }

  /**
   * Logout user by clearing authentication cookies
   * POST /auth/logout
   * @param response - Express response object for clearing cookies
   */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Res({ passthrough: true }) response: Response): Promise<void> {
    // Clear both cookies
    response.clearCookie('accessToken', { path: '/' });
    response.clearCookie('refreshToken', { path: '/' });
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
  async getCurrentUser(@Req() request: AuthenticatedRequest): Promise<UserResponse> {
    return {
      id: request.user.id,
      email: request.user.email,
    };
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
    const refreshToken = request.cookies?.refreshToken;

    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token missing');
    }

    // Validate refresh token and extract payload
    const payload = await this.authService.validateRefreshToken(refreshToken);

    // Generate new access token
    const newAccessToken = this.authService.generateAccessToken(
      payload.sub,
      payload.email,
    );

    // Set new access token cookie with 15-minute expiration
    response.cookie('accessToken', newAccessToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 15 * 60 * 1000, // 15 minutes
    });
  }
}
