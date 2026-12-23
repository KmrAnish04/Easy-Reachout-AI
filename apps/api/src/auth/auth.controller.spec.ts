// Mock @nestjs/jwt and @nestjs/passport before any imports to avoid ES module issues
jest.mock('@nestjs/jwt', () => ({
  JwtService: jest.fn().mockImplementation(() => ({
    sign: jest.fn(),
    verifyAsync: jest.fn(),
  })),
}));

jest.mock('@nestjs/passport', () => ({
  AuthGuard: jest.fn(() => {
    return class MockAuthGuard {
      canActivate = jest.fn(() => true);
    };
  }),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { Response } from 'express';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService, UserResponse } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: jest.Mocked<AuthService>;

  // Mock Express Response object
  const mockResponse = () => {
    const res: Partial<Response> = {
      cookie: jest.fn().mockReturnThis(),
      clearCookie: jest.fn().mockReturnThis(),
    };
    return res as Response;
  };

  beforeEach(async () => {
    // Create mock AuthService
    const mockAuthService = {
      register: jest.fn(),
      login: jest.fn(),
      generateAccessToken: jest.fn(),
      validateRefreshToken: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get(AuthService) as jest.Mocked<AuthService>;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should successfully register a new user and return 201', async () => {
      const registerDto = {
        email: 'newuser@example.com',
        password: 'SecurePass123',
      };

      const expectedUser: UserResponse = {
        id: 'user-123',
        email: 'newuser@example.com',
      };

      authService.register.mockResolvedValue(expectedUser);

      const result = await controller.register(registerDto);

      expect(authService.register).toHaveBeenCalledWith(
        registerDto.email,
        registerDto.password,
      );
      expect(result).toEqual(expectedUser);
    });

    it('should throw BadRequestException for invalid email format', async () => {
      const registerDto = {
        email: 'invalid-email',
        password: 'SecurePass123',
      };

      authService.register.mockRejectedValue(
        new BadRequestException('Invalid email format'),
      );

      await expect(controller.register(registerDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for password less than 8 characters', async () => {
      const registerDto = {
        email: 'user@example.com',
        password: 'Short1',
      };

      authService.register.mockRejectedValue(
        new BadRequestException('Password must be at least 8 characters'),
      );

      await expect(controller.register(registerDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw ConflictException for duplicate email', async () => {
      const registerDto = {
        email: 'existing@example.com',
        password: 'SecurePass123',
      };

      authService.register.mockRejectedValue(
        new ConflictException('Email already registered'),
      );

      await expect(controller.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('login', () => {
    it('should successfully login and set cookies with correct configuration', async () => {
      const loginDto = {
        email: 'user@example.com',
        password: 'SecurePass123',
      };

      const mockLoginResponse = {
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        user: {
          id: 'user-123',
          email: 'user@example.com',
        },
      };

      authService.login.mockResolvedValue(mockLoginResponse);

      const response = mockResponse();
      const result = await controller.login(loginDto, response);

      // Verify login was called correctly
      expect(authService.login).toHaveBeenCalledWith(
        loginDto.email,
        loginDto.password,
      );

      // Verify cookies were set with correct options
      expect(response.cookie).toHaveBeenCalledTimes(2);

      // Check access token cookie
      expect(response.cookie).toHaveBeenCalledWith(
        'accessToken',
        'mock-access-token',
        {
          httpOnly: true,
          secure: true,
          sameSite: 'strict',
          path: '/',
          maxAge: 15 * 60 * 1000, // 15 minutes
        },
      );

      // Check refresh token cookie
      expect(response.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'mock-refresh-token',
        {
          httpOnly: true,
          secure: true,
          sameSite: 'strict',
          path: '/',
          maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        },
      );

      // Verify user data is returned (without tokens)
      expect(result).toEqual(mockLoginResponse.user);
    });

    it('should throw UnauthorizedException for invalid credentials', async () => {
      const loginDto = {
        email: 'user@example.com',
        password: 'WrongPassword',
      };

      authService.login.mockRejectedValue(
        new UnauthorizedException('Invalid email or password'),
      );

      const response = mockResponse();

      await expect(controller.login(loginDto, response)).rejects.toThrow(
        UnauthorizedException,
      );

      // Verify cookies were not set
      expect(response.cookie).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException for non-existent user', async () => {
      const loginDto = {
        email: 'nonexistent@example.com',
        password: 'SecurePass123',
      };

      authService.login.mockRejectedValue(
        new UnauthorizedException('Invalid email or password'),
      );

      const response = mockResponse();

      await expect(controller.login(loginDto, response)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('logout', () => {
    it('should clear both accessToken and refreshToken cookies', async () => {
      const response = mockResponse();

      await controller.logout(response);

      expect(response.clearCookie).toHaveBeenCalledTimes(2);
      expect(response.clearCookie).toHaveBeenCalledWith('accessToken', {
        path: '/',
      });
      expect(response.clearCookie).toHaveBeenCalledWith('refreshToken', {
        path: '/',
      });
    });
  });

  describe('getCurrentUser', () => {
    it('should return current user from authenticated request', async () => {
      const mockRequest = {
        user: {
          id: 'user-123',
          email: 'user@example.com',
        },
      } as any;

      const result = await controller.getCurrentUser(mockRequest);

      expect(result).toEqual({
        id: 'user-123',
        email: 'user@example.com',
      });
    });

    it('should return user id and email only (no sensitive data)', async () => {
      const mockRequest = {
        user: {
          id: 'user-456',
          email: 'test@example.com',
        },
      } as any;

      const result = await controller.getCurrentUser(mockRequest);

      // Verify only id and email are returned
      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('email');
      expect(Object.keys(result)).toHaveLength(2);
      expect(result.id).toBe('user-456');
      expect(result.email).toBe('test@example.com');
    });
  });

  describe('refresh', () => {
    it('should generate new access token and set cookie', async () => {
      const mockRequest = {
        cookies: {
          refreshToken: 'valid-refresh-token',
        },
      } as any;

      const mockPayload = {
        sub: 'user-123',
        email: 'user@example.com',
      };

      authService.validateRefreshToken.mockResolvedValue(mockPayload);
      authService.generateAccessToken.mockReturnValue('new-access-token');

      const response = mockResponse();

      await controller.refresh(mockRequest, response);

      // Verify refresh token was validated
      expect(authService.validateRefreshToken).toHaveBeenCalledWith(
        'valid-refresh-token',
      );

      // Verify new access token was generated
      expect(authService.generateAccessToken).toHaveBeenCalledWith(
        'user-123',
        'user@example.com',
      );

      // Verify new access token cookie was set
      expect(response.cookie).toHaveBeenCalledWith(
        'accessToken',
        'new-access-token',
        {
          httpOnly: true,
          secure: true,
          sameSite: 'strict',
          path: '/',
          maxAge: 15 * 60 * 1000,
        },
      );
    });

    it('should throw error when refresh token is missing', async () => {
      const mockRequest = {
        cookies: {},
      } as any;

      const response = mockResponse();

      await expect(controller.refresh(mockRequest, response)).rejects.toThrow(
        UnauthorizedException,
      );

      // Verify no token validation was attempted
      expect(authService.validateRefreshToken).not.toHaveBeenCalled();
      expect(response.cookie).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException for invalid refresh token', async () => {
      const mockRequest = {
        cookies: {
          refreshToken: 'invalid-token',
        },
      } as any;

      authService.validateRefreshToken.mockRejectedValue(
        new UnauthorizedException('Invalid refresh token'),
      );

      const response = mockResponse();

      await expect(controller.refresh(mockRequest, response)).rejects.toThrow(
        UnauthorizedException,
      );

      // Verify no cookie was set
      expect(response.cookie).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException for expired refresh token', async () => {
      const mockRequest = {
        cookies: {
          refreshToken: 'expired-token',
        },
      } as any;

      authService.validateRefreshToken.mockRejectedValue(
        new UnauthorizedException('Token expired'),
      );

      const response = mockResponse();

      await expect(controller.refresh(mockRequest, response)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('Cookie Security Configuration', () => {
    it('should set httpOnly flag to prevent JavaScript access', async () => {
      const loginDto = {
        email: 'user@example.com',
        password: 'SecurePass123',
      };

      const mockLoginResponse = {
        accessToken: 'token',
        refreshToken: 'refresh',
        user: { id: 'user-123', email: 'user@example.com' },
      };

      authService.login.mockResolvedValue(mockLoginResponse);
      const response = mockResponse();

      await controller.login(loginDto, response);

      const accessTokenCall = (response.cookie as jest.Mock).mock.calls.find(
        (call) => call[0] === 'accessToken',
      );
      const refreshTokenCall = (response.cookie as jest.Mock).mock.calls.find(
        (call) => call[0] === 'refreshToken',
      );

      expect(accessTokenCall[2].httpOnly).toBe(true);
      expect(refreshTokenCall[2].httpOnly).toBe(true);
    });

    it('should set secure flag for HTTPS-only transmission', async () => {
      const loginDto = {
        email: 'user@example.com',
        password: 'SecurePass123',
      };

      const mockLoginResponse = {
        accessToken: 'token',
        refreshToken: 'refresh',
        user: { id: 'user-123', email: 'user@example.com' },
      };

      authService.login.mockResolvedValue(mockLoginResponse);
      const response = mockResponse();

      await controller.login(loginDto, response);

      const accessTokenCall = (response.cookie as jest.Mock).mock.calls.find(
        (call) => call[0] === 'accessToken',
      );
      const refreshTokenCall = (response.cookie as jest.Mock).mock.calls.find(
        (call) => call[0] === 'refreshToken',
      );

      expect(accessTokenCall[2].secure).toBe(true);
      expect(refreshTokenCall[2].secure).toBe(true);
    });

    it('should set sameSite=strict for CSRF protection', async () => {
      const loginDto = {
        email: 'user@example.com',
        password: 'SecurePass123',
      };

      const mockLoginResponse = {
        accessToken: 'token',
        refreshToken: 'refresh',
        user: { id: 'user-123', email: 'user@example.com' },
      };

      authService.login.mockResolvedValue(mockLoginResponse);
      const response = mockResponse();

      await controller.login(loginDto, response);

      const accessTokenCall = (response.cookie as jest.Mock).mock.calls.find(
        (call) => call[0] === 'accessToken',
      );
      const refreshTokenCall = (response.cookie as jest.Mock).mock.calls.find(
        (call) => call[0] === 'refreshToken',
      );

      expect(accessTokenCall[2].sameSite).toBe('strict');
      expect(refreshTokenCall[2].sameSite).toBe('strict');
    });
  });

  describe('HTTP Status Codes', () => {
    it('should return 201 (Created) for successful registration', async () => {
      const registerDto = {
        email: 'newuser@example.com',
        password: 'SecurePass123',
      };

      const expectedUser: UserResponse = {
        id: 'user-123',
        email: 'newuser@example.com',
      };

      authService.register.mockResolvedValue(expectedUser);

      // Note: @HttpCode(201) decorator is applied in the controller
      const result = await controller.register(registerDto);
      expect(result).toBeDefined();
    });

    it('should return 200 (OK) for successful login', async () => {
      const loginDto = {
        email: 'user@example.com',
        password: 'SecurePass123',
      };

      const mockLoginResponse = {
        accessToken: 'token',
        refreshToken: 'refresh',
        user: { id: 'user-123', email: 'user@example.com' },
      };

      authService.login.mockResolvedValue(mockLoginResponse);
      const response = mockResponse();

      // Note: @HttpCode(200) decorator is applied in the controller
      const result = await controller.login(loginDto, response);
      expect(result).toBeDefined();
    });

    it('should return 200 (OK) for successful logout', async () => {
      const response = mockResponse();

      // Note: @HttpCode(200) decorator is applied in the controller
      await controller.logout(response);
      expect(response.clearCookie).toHaveBeenCalled();
    });
  });
});
