// Mock @nestjs/passport to avoid ES module issues
const mockPassportStrategy = jest.fn().mockImplementation(() => {
  return class {
    constructor() {}
  };
});

jest.mock('@nestjs/passport', () => ({
  PassportStrategy: mockPassportStrategy,
}));

import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';
import { SessionsRepository } from './sessions.repository';
import { JwtPayload } from './auth.service';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config: Record<string, string> = {
        JWT_SECRET: 'test-secret-key-with-at-least-32-characters',
      };
      return config[key];
    }),
  };

  const mockSessions = { findUser: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: SessionsRepository, useValue: mockSessions },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
  });

  describe('validate', () => {
    it('should return the user of the session', async () => {
      const payload: JwtPayload = {
        sub: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        sid: 'session-1',
      };

      const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
      };

      mockSessions.findUser.mockResolvedValue(mockUser);

      const result = await strategy.validate(payload);

      expect(result).toEqual({
        id: mockUser.id,
        email: mockUser.email,
      });
      expect(mockSessions.findUser).toHaveBeenCalledWith('session-1');
    });

    it('should throw UnauthorizedException when the session has ended', async () => {
      const payload: JwtPayload = {
        sub: 'non-existent-user-id',
        email: 'nonexistent@example.com',
        sid: 'ended',
      };

      mockSessions.findUser.mockResolvedValue(null);

      await expect(strategy.validate(payload)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(strategy.validate(payload)).rejects.toThrow(
        'Session has ended',
      );
    });

    it('should reject a token from before sessions existed', async () => {
      await expect(
        strategy.validate({ sub: 'user-id', email: 'user@example.com' }),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockSessions.findUser).not.toHaveBeenCalled();
    });
  });
});
