// Mock @nestjs/jwt before any imports to avoid ES module issues
const mockSign = jest.fn();
const mockVerifyAsync = jest.fn();

jest.mock('@nestjs/jwt', () => ({
  JwtService: jest.fn().mockImplementation(() => ({
    sign: mockSign,
    verifyAsync: mockVerifyAsync,
  })),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { AuthService, JwtPayload } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';

describe('AuthService', () => {
  let service: AuthService;

  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config: Record<string, string> = {
        JWT_SECRET: 'test-secret-key-with-at-least-32-characters',
        JWT_REFRESH_SECRET:
          'test-refresh-secret-key-with-at-least-32-characters',
      };
      return config[key];
    }),
  };

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  const mockPasswordService = {
    hashPassword: jest.fn(),
    verifyPassword: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        JwtService,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: PasswordService, useValue: mockPasswordService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    const validEmail = 'test@example.com';
    const validPassword = 'password123';
    const hashedPassword = 'hashed_password_123';
    const userId = '123e4567-e89b-12d3-a456-426614174000';

    it('should successfully register a new user with valid email and password', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPasswordService.hashPassword.mockResolvedValue(hashedPassword);
      mockPrismaService.user.create.mockResolvedValue({
        id: userId,
        email: validEmail,
        passwordHash: hashedPassword,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.register(validEmail, validPassword);

      expect(result).toEqual({
        id: userId,
        email: validEmail,
      });
      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: validEmail },
      });
      expect(mockPasswordService.hashPassword).toHaveBeenCalledWith(
        validPassword,
      );
      expect(mockPrismaService.user.create).toHaveBeenCalledWith({
        data: {
          email: validEmail,
          passwordHash: hashedPassword,
        },
      });
    });

    it('should throw BadRequestException for password less than 8 characters', async () => {
      const shortPassword = '1234567'; // 7 characters

      await expect(service.register(validEmail, shortPassword)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.register(validEmail, shortPassword)).rejects.toThrow(
        'Password must be at least 8 characters',
      );

      // Should not check database or hash password
      expect(mockPrismaService.user.findUnique).not.toHaveBeenCalled();
      expect(mockPasswordService.hashPassword).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException for invalid email format', async () => {
      const invalidEmails = [
        'notanemail',
        '@nodomain.com',
        'user@',
        'user name@domain.com',
      ];

      // The email validation should fail before any service calls
      for (const invalidEmail of invalidEmails) {
        try {
          await service.register(invalidEmail, validPassword);
          fail('Expected BadRequestException to be thrown');
        } catch (error: any) {
          expect(error).toBeInstanceOf(BadRequestException);
          expect(error.message).toBe('Invalid email format');
        }
      }
    });

    it('should throw ConflictException when email already exists', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        id: userId,
        email: validEmail,
        passwordHash: hashedPassword,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(service.register(validEmail, validPassword)).rejects.toThrow(
        ConflictException,
      );
      await expect(service.register(validEmail, validPassword)).rejects.toThrow(
        'Email already registered',
      );

      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: validEmail },
      });
      // Should not proceed to hash password or create user
      expect(mockPasswordService.hashPassword).not.toHaveBeenCalled();
      expect(mockPrismaService.user.create).not.toHaveBeenCalled();
    });

    it('should hash password before storing in database', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPasswordService.hashPassword.mockResolvedValue(hashedPassword);
      mockPrismaService.user.create.mockResolvedValue({
        id: userId,
        email: validEmail,
        passwordHash: hashedPassword,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await service.register(validEmail, validPassword);

      // Verify password is hashed with the plain text password
      expect(mockPasswordService.hashPassword).toHaveBeenCalledWith(
        validPassword,
      );

      // Verify user is created with the hashed password, not plain text
      expect(mockPrismaService.user.create).toHaveBeenCalledWith({
        data: {
          email: validEmail,
          passwordHash: hashedPassword,
        },
      });

      // Ensure the hashed password is different from plain password
      expect(hashedPassword).not.toBe(validPassword);
    });

    it('should return only id and email, excluding passwordHash', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPasswordService.hashPassword.mockResolvedValue(hashedPassword);
      mockPrismaService.user.create.mockResolvedValue({
        id: userId,
        email: validEmail,
        passwordHash: hashedPassword,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.register(validEmail, validPassword);

      // Result should only contain id and email
      expect(result).toEqual({
        id: userId,
        email: validEmail,
      });

      // Ensure no sensitive fields are returned
      expect(result).not.toHaveProperty('passwordHash');
      expect(result).not.toHaveProperty('password');
    });
  });

  describe('generateAccessToken', () => {
    it('should generate access token with correct payload and 15-minute expiration', () => {
      const userId = '123e4567-e89b-12d3-a456-426614174000';
      const email = 'test@example.com';
      const expectedToken = 'access-token';

      mockSign.mockReturnValue(expectedToken);

      const result = service.generateAccessToken(userId, email);

      expect(result).toBe(expectedToken);
      expect(mockSign).toHaveBeenCalledWith(
        { sub: userId, email },
        {
          secret: 'test-secret-key-with-at-least-32-characters',
          expiresIn: '15m',
        },
      );
    });

    it('should use JWT_SECRET from config service', () => {
      const userId = 'user-id';
      const email = 'user@example.com';

      service.generateAccessToken(userId, email);

      expect(mockConfigService.get).toHaveBeenCalledWith('JWT_SECRET');
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate refresh token with correct payload and 7-day expiration', () => {
      const userId = '123e4567-e89b-12d3-a456-426614174000';
      const email = 'test@example.com';
      const expectedToken = 'refresh-token';

      mockSign.mockReturnValue(expectedToken);

      const result = service.generateRefreshToken(userId, email);

      expect(result).toBe(expectedToken);
      expect(mockSign).toHaveBeenCalledWith(
        { sub: userId, email },
        {
          secret: 'test-refresh-secret-key-with-at-least-32-characters',
          expiresIn: '7d',
        },
      );
    });

    it('should use JWT_REFRESH_SECRET from config service', () => {
      const userId = 'user-id';
      const email = 'user@example.com';

      service.generateRefreshToken(userId, email);

      expect(mockConfigService.get).toHaveBeenCalledWith('JWT_REFRESH_SECRET');
    });
  });

  describe('validateRefreshToken', () => {
    it('should successfully validate and return payload for valid token', async () => {
      const token = 'valid-refresh-token';
      const expectedPayload: JwtPayload = {
        sub: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
      };

      mockVerifyAsync.mockResolvedValue(expectedPayload);

      const result = await service.validateRefreshToken(token);

      expect(result).toEqual(expectedPayload);
      expect(mockVerifyAsync).toHaveBeenCalledWith(token, {
        secret: 'test-refresh-secret-key-with-at-least-32-characters',
      });
    });

    it('should throw error for expired token', async () => {
      const token = 'expired-token';
      const error = new Error('Token expired');

      mockVerifyAsync.mockRejectedValue(error);

      await expect(service.validateRefreshToken(token)).rejects.toThrow(
        'Invalid refresh token',
      );
    });

    it('should throw error for invalid token', async () => {
      const token = 'invalid-token';
      const error = new Error('Invalid signature');

      mockVerifyAsync.mockRejectedValue(error);

      await expect(service.validateRefreshToken(token)).rejects.toThrow(
        'Invalid refresh token',
      );
    });

    it('should throw error for malformed token', async () => {
      const token = 'malformed.token';
      const error = new Error('jwt malformed');

      mockVerifyAsync.mockRejectedValue(error);

      await expect(service.validateRefreshToken(token)).rejects.toThrow(
        'Invalid refresh token',
      );
    });
  });

  describe('login', () => {
    const validEmail = 'test@example.com';
    const validPassword = 'password123';
    const userId = '123e4567-e89b-12d3-a456-426614174000';
    const passwordHash = 'hashed_password_123';
    const accessToken = 'access-token-jwt';
    const refreshToken = 'refresh-token-jwt';

    it('should successfully login with valid credentials and return tokens and user data', async () => {
      // Mock user found in database
      mockPrismaService.user.findUnique.mockResolvedValue({
        id: userId,
        email: validEmail,
        passwordHash: passwordHash,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Mock password verification success
      mockPasswordService.verifyPassword.mockResolvedValue(true);

      // Mock token generation
      mockSign
        .mockReturnValueOnce(accessToken) // First call for access token
        .mockReturnValueOnce(refreshToken); // Second call for refresh token

      const result = await service.login(validEmail, validPassword);

      // Verify result structure
      expect(result).toEqual({
        accessToken,
        refreshToken,
        user: {
          id: userId,
          email: validEmail,
        },
      });

      // Verify user lookup was called
      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: validEmail },
      });

      // Verify password was verified
      expect(mockPasswordService.verifyPassword).toHaveBeenCalledWith(
        validPassword,
        passwordHash,
      );

      // Verify tokens were generated with correct parameters
      expect(mockSign).toHaveBeenCalledTimes(2);
    });

    it('should return 401 error when email does not exist', async () => {
      // Mock user not found in database
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.login(validEmail, validPassword)).rejects.toThrow(
        'Invalid email or password',
      );

      // Verify user lookup was attempted
      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: validEmail },
      });

      // Verify password verification was not called
      expect(mockPasswordService.verifyPassword).not.toHaveBeenCalled();

      // Verify tokens were not generated
      expect(mockSign).not.toHaveBeenCalled();
    });

    it('should return 401 error when password is incorrect', async () => {
      // Mock user found in database
      mockPrismaService.user.findUnique.mockResolvedValue({
        id: userId,
        email: validEmail,
        passwordHash: passwordHash,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Mock password verification failure
      mockPasswordService.verifyPassword.mockResolvedValue(false);

      await expect(service.login(validEmail, validPassword)).rejects.toThrow(
        'Invalid email or password',
      );

      // Verify user lookup was called
      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: validEmail },
      });

      // Verify password was verified
      expect(mockPasswordService.verifyPassword).toHaveBeenCalledWith(
        validPassword,
        passwordHash,
      );

      // Verify tokens were not generated
      expect(mockSign).not.toHaveBeenCalled();
    });

    it('should not reveal whether email exists in error messages', async () => {
      // Test 1: Non-existent email
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      let errorMessage1: string | undefined;
      try {
        await service.login('nonexistent@example.com', 'password123');
      } catch (error: any) {
        errorMessage1 = error.message;
      }

      // Test 2: Existing email with wrong password
      mockPrismaService.user.findUnique.mockResolvedValue({
        id: userId,
        email: validEmail,
        passwordHash: passwordHash,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockPasswordService.verifyPassword.mockResolvedValue(false);

      let errorMessage2: string | undefined;
      try {
        await service.login(validEmail, 'wrongpassword');
      } catch (error: any) {
        errorMessage2 = error.message;
      }

      // Both error messages should be identical
      expect(errorMessage1).toBe('Invalid email or password');
      expect(errorMessage2).toBe('Invalid email or password');
      expect(errorMessage1).toBe(errorMessage2);

      // The generic error message should not contain words like "user", "not found", "exists"
      expect(errorMessage1?.toLowerCase()).not.toContain('user');
      expect(errorMessage1?.toLowerCase()).not.toContain('not found');
      expect(errorMessage1?.toLowerCase()).not.toContain('exists');
    });
  });
});
