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
import { ConflictException } from '@nestjs/common';
import { AuthService, JwtPayload } from './auth.service';
import { EmailTakenError, UsersRepository } from '../users/users.repository';
import { PasswordService } from './password.service';
import { SessionsRepository } from './sessions.repository';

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

  const mockUsers = {
    findByEmail: jest.fn(),
    create: jest.fn(),
  };

  const mockSessions = {
    start: jest.fn(),
    findUser: jest.fn(),
    end: jest.fn(),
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
        { provide: UsersRepository, useValue: mockUsers },
        { provide: SessionsRepository, useValue: mockSessions },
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
      mockUsers.findByEmail.mockResolvedValue(null);
      mockPasswordService.hashPassword.mockResolvedValue(hashedPassword);
      mockUsers.create.mockResolvedValue({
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
      expect(mockUsers.findByEmail).toHaveBeenCalledWith(validEmail);
      expect(mockPasswordService.hashPassword).toHaveBeenCalledWith(
        validPassword,
      );
      expect(mockUsers.create).toHaveBeenCalledWith({
        email: validEmail,
        passwordHash: hashedPassword,
      });
    });

    it('should throw ConflictException when email already exists', async () => {
      mockUsers.findByEmail.mockResolvedValue({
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

      expect(mockUsers.findByEmail).toHaveBeenCalledWith(validEmail);
      // Should not proceed to hash password or create user
      expect(mockPasswordService.hashPassword).not.toHaveBeenCalled();
      expect(mockUsers.create).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when another request takes the email first', async () => {
      mockUsers.findByEmail.mockResolvedValue(null);
      mockPasswordService.hashPassword.mockResolvedValue(hashedPassword);
      mockUsers.create.mockRejectedValue(new EmailTakenError());

      await expect(service.register(validEmail, validPassword)).rejects.toThrow(
        new ConflictException('Email already registered'),
      );
    });

    it('should pass on other database errors', async () => {
      const failure = new Error('connection lost');
      mockUsers.findByEmail.mockResolvedValue(null);
      mockPasswordService.hashPassword.mockResolvedValue(hashedPassword);
      mockUsers.create.mockRejectedValue(failure);

      await expect(service.register(validEmail, validPassword)).rejects.toBe(
        failure,
      );
    });

    it('should hash password before storing in database', async () => {
      mockUsers.findByEmail.mockResolvedValue(null);
      mockPasswordService.hashPassword.mockResolvedValue(hashedPassword);
      mockUsers.create.mockResolvedValue({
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
      expect(mockUsers.create).toHaveBeenCalledWith({
        email: validEmail,
        passwordHash: hashedPassword,
      });

      // Ensure the hashed password is different from plain password
      expect(hashedPassword).not.toBe(validPassword);
    });

    it('should return only id and email, excluding passwordHash', async () => {
      mockUsers.findByEmail.mockResolvedValue(null);
      mockPasswordService.hashPassword.mockResolvedValue(hashedPassword);
      mockUsers.create.mockResolvedValue({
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

      const result = service.generateAccessToken(userId, email, 'session-1');

      expect(result).toBe(expectedToken);
      expect(mockSign).toHaveBeenCalledWith(
        { sub: userId, email, sid: 'session-1' },
        {
          secret: 'test-secret-key-with-at-least-32-characters',
          expiresIn: '15m',
        },
      );
    });

    it('should use JWT_SECRET from config service', () => {
      const userId = 'user-id';
      const email = 'user@example.com';

      service.generateAccessToken(userId, email, 'session-1');

      expect(mockConfigService.get).toHaveBeenCalledWith('JWT_SECRET', {
        infer: true,
      });
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate refresh token with correct payload and 7-day expiration', () => {
      const userId = '123e4567-e89b-12d3-a456-426614174000';
      const email = 'test@example.com';
      const expectedToken = 'refresh-token';

      mockSign.mockReturnValue(expectedToken);

      const result = service.generateRefreshToken(userId, email, 'session-1');

      expect(result).toBe(expectedToken);
      expect(mockSign).toHaveBeenCalledWith(
        { sub: userId, email, sid: 'session-1' },
        {
          secret: 'test-refresh-secret-key-with-at-least-32-characters',
          expiresIn: '7d',
        },
      );
    });

    it('should use JWT_REFRESH_SECRET from config service', () => {
      const userId = 'user-id';
      const email = 'user@example.com';

      service.generateRefreshToken(userId, email, 'session-1');

      expect(mockConfigService.get).toHaveBeenCalledWith('JWT_REFRESH_SECRET', {
        infer: true,
      });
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

  describe('refreshAccessToken', () => {
    it('should sign a new access token for the user of the session', async () => {
      mockVerifyAsync.mockResolvedValue({
        sub: 'user-1',
        email: 'old@b.co',
        sid: 'session-1',
      });
      mockSessions.findUser.mockResolvedValue({
        id: 'user-1',
        email: 'a@b.co',
      });
      mockSign.mockReturnValueOnce('new-access-token');

      expect(await service.refreshAccessToken('refresh-token')).toBe(
        'new-access-token',
      );
      expect(mockSign).toHaveBeenCalledWith(
        { sub: 'user-1', email: 'a@b.co', sid: 'session-1' },
        expect.objectContaining({ expiresIn: '15m' }),
      );
    });

    it.each([
      ['whose session has ended', { sub: 'u', email: 'a@b.co', sid: 'ended' }],
      ['from before sessions existed', { sub: 'u', email: 'a@b.co' }],
    ])('should reject a token %s', async (_case, payload) => {
      mockVerifyAsync.mockResolvedValue(payload);
      mockSessions.findUser.mockResolvedValue(null);

      await expect(service.refreshAccessToken('token')).rejects.toThrow(
        'Invalid refresh token',
      );
      expect(mockSign).not.toHaveBeenCalled();
    });

    it('should not sign anything for an invalid refresh token', async () => {
      mockVerifyAsync.mockRejectedValue(new Error('jwt expired'));

      await expect(service.refreshAccessToken('bad')).rejects.toThrow(
        'Invalid refresh token',
      );
      expect(mockSign).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('should end the session of the refresh token', async () => {
      mockVerifyAsync.mockResolvedValue({ sub: 'u', sid: 'session-1' });

      await service.logout('refresh-token');

      expect(mockSessions.end).toHaveBeenCalledWith('session-1');
    });

    it('should ignore an invalid token', async () => {
      mockVerifyAsync.mockRejectedValue(new Error('jwt expired'));

      await service.logout('bad');

      expect(mockSessions.end).not.toHaveBeenCalled();
    });

    it('should not hide a database failure', async () => {
      mockVerifyAsync.mockResolvedValue({ sub: 'u', sid: 'session-1' });
      mockSessions.end.mockRejectedValueOnce(new Error('connection lost'));

      await expect(service.logout('refresh-token')).rejects.toThrow(
        'connection lost',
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
      mockUsers.findByEmail.mockResolvedValue({
        id: userId,
        email: validEmail,
        passwordHash: passwordHash,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Mock password verification success
      mockPasswordService.verifyPassword.mockResolvedValue(true);

      mockSessions.start.mockResolvedValue('session-1');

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
      expect(mockUsers.findByEmail).toHaveBeenCalledWith(validEmail);

      // Verify password was verified
      expect(mockPasswordService.verifyPassword).toHaveBeenCalledWith(
        validPassword,
        passwordHash,
      );

      // Both tokens name the session that was started
      const [startedFor, expiresAt] = mockSessions.start.mock.calls[0];
      expect(startedFor).toBe(userId);
      const days = (expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000);
      expect(days).toBeCloseTo(7, 2);
      expect(mockSign.mock.calls.map(([payload]) => payload.sid)).toEqual([
        'session-1',
        'session-1',
      ]);
    });

    it('should return 401 error when email does not exist', async () => {
      // Mock user not found in database
      mockUsers.findByEmail.mockResolvedValue(null);

      await expect(service.login(validEmail, validPassword)).rejects.toThrow(
        'Invalid email or password',
      );

      // Verify user lookup was attempted
      expect(mockUsers.findByEmail).toHaveBeenCalledWith(validEmail);

      // A password is still checked, so the answer takes as long
      expect(mockPasswordService.verifyPassword).toHaveBeenCalledWith(
        validPassword,
        null,
      );

      // Verify tokens were not generated
      expect(mockSign).not.toHaveBeenCalled();
    });

    it('should return 401 error when password is incorrect', async () => {
      // Mock user found in database
      mockUsers.findByEmail.mockResolvedValue({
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
      expect(mockUsers.findByEmail).toHaveBeenCalledWith(validEmail);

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
      mockUsers.findByEmail.mockResolvedValue(null);

      let errorMessage1: string | undefined;
      try {
        await service.login('nonexistent@example.com', 'password123');
      } catch (error: any) {
        errorMessage1 = error.message;
      }

      // Test 2: Existing email with wrong password
      mockUsers.findByEmail.mockResolvedValue({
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
