import { Test, TestingModule } from '@nestjs/testing';
import { PasswordService } from './password.service';

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PasswordService],
    }).compile();

    service = module.get<PasswordService>(PasswordService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('hashPassword', () => {
    it('should hash a password', async () => {
      const password = 'testPassword123';
      const hash = await service.hashPassword(password);

      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
      expect(hash).not.toBe(password);
    });

    it('should generate different hashes for the same password', async () => {
      const password = 'samePassword123';
      const hash1 = await service.hashPassword(password);
      const hash2 = await service.hashPassword(password);

      expect(hash1).not.toBe(hash2);
      expect(hash1).toBeDefined();
      expect(hash2).toBeDefined();
    });
  });

  describe('verifyPassword', () => {
    it('should return true for correct password', async () => {
      const password = 'correctPassword123';
      const hash = await service.hashPassword(password);

      const result = await service.verifyPassword(password, hash);

      expect(result).toBe(true);
    });

    it('should return false for incorrect password', async () => {
      const correctPassword = 'correctPassword123';
      const incorrectPassword = 'wrongPassword456';
      const hash = await service.hashPassword(correctPassword);

      const result = await service.verifyPassword(incorrectPassword, hash);

      expect(result).toBe(false);
    });

    it('should handle invalid hash format', async () => {
      const password = 'testPassword123';
      const invalidHash = 'not-a-valid-argon2-hash';

      const result = await service.verifyPassword(password, invalidHash);

      expect(result).toBe(false);
    });

    it('should handle empty hash string', async () => {
      const password = 'testPassword123';
      const emptyHash = '';

      const result = await service.verifyPassword(password, emptyHash);

      expect(result).toBe(false);
    });

    it('should do the same work without a hash, and never match', async () => {
      const hash = await service.hashPassword('testPassword123');
      const time = async (stored: string | null) => {
        const start = performance.now();
        const matches = await service.verifyPassword('guess', stored);
        expect(matches).toBe(false);
        return performance.now() - start;
      };

      await time(null); // waits for the decoy hash
      const real = await time(hash);
      const decoy = await time(null);

      // Skipping the work would be over 100 times faster.
      expect(decoy).toBeGreaterThan(real / 10);
    });

    it('should handle malformed hash', async () => {
      const password = 'testPassword123';
      const malformedHash = '$argon2id$v=19$m=65536$invalid';

      const result = await service.verifyPassword(password, malformedHash);

      expect(result).toBe(false);
    });
  });
});
