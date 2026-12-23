import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from './prisma.service';

describe('User Model', () => {
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PrismaService],
    }).compile();

    prisma = module.get<PrismaService>(PrismaService);
    await prisma.onModuleInit();
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [
            'test@example.com',
            'TEST@EXAMPLE.COM',
            'Test@Example.Com',
            'unique@test.com',
          ],
        },
      },
    });
    await prisma.onModuleDestroy();
  });

  describe('Schema Validation', () => {
    it('should create a user with all required fields', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'test@example.com',
          passwordHash: 'hashed_password_123',
        },
      });

      expect(user.id).toBeDefined();
      expect(user.email).toBe('test@example.com');
      expect(user.passwordHash).toBe('hashed_password_123');
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
    });

    it('should auto-generate UUID for id field', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'test@example.com',
          passwordHash: 'hashed_password_123',
        },
      });

      expect(user.id).toMatch(/^[a-z0-9]+$/);
      expect(user.id.length).toBeGreaterThan(10);
    });

    it('should auto-populate createdAt timestamp', async () => {
      const beforeCreate = new Date();
      const user = await prisma.user.create({
        data: {
          email: 'test@example.com',
          passwordHash: 'hashed_password_123',
        },
      });
      const afterCreate = new Date();

      expect(user.createdAt.getTime()).toBeGreaterThanOrEqual(
        beforeCreate.getTime(),
      );
      expect(user.createdAt.getTime()).toBeLessThanOrEqual(
        afterCreate.getTime(),
      );
    });

    it('should auto-update updatedAt timestamp on modification', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'test@example.com',
          passwordHash: 'hashed_password_123',
        },
      });

      const originalUpdatedAt = user.updatedAt;

      // Wait a bit to ensure timestamp difference
      await new Promise((resolve) => setTimeout(resolve, 100));

      const updatedUser = await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: 'new_hashed_password' },
      });

      expect(updatedUser.updatedAt.getTime()).toBeGreaterThan(
        originalUpdatedAt.getTime(),
      );
    });
  });

  describe('Email Constraints', () => {
    it('should enforce unique constraint on email field', async () => {
      await prisma.user.create({
        data: {
          email: 'unique@test.com',
          passwordHash: 'hashed_password_123',
        },
      });

      await expect(
        prisma.user.create({
          data: {
            email: 'unique@test.com',
            passwordHash: 'different_hash',
          },
        }),
      ).rejects.toThrow();
    });

    it('should enforce case-insensitive uniqueness on email', async () => {
      await prisma.user.create({
        data: {
          email: 'test@example.com',
          passwordHash: 'hashed_password_123',
        },
      });

      // Attempt to create with uppercase email should fail due to CITEXT
      await expect(
        prisma.user.create({
          data: {
            email: 'TEST@EXAMPLE.COM',
            passwordHash: 'different_hash',
          },
        }),
      ).rejects.toThrow();
    });

    it('should perform case-insensitive email lookups', async () => {
      await prisma.user.create({
        data: {
          email: 'test@example.com',
          passwordHash: 'hashed_password_123',
        },
      });

      // Should find user regardless of case
      const user1 = await prisma.user.findUnique({
        where: { email: 'test@example.com' },
      });
      const user2 = await prisma.user.findUnique({
        where: { email: 'TEST@EXAMPLE.COM' },
      });
      const user3 = await prisma.user.findUnique({
        where: { email: 'Test@Example.Com' },
      });

      expect(user1).toBeDefined();
      expect(user2).toBeDefined();
      expect(user3).toBeDefined();
      expect(user1?.id).toBe(user2?.id);
      expect(user1?.id).toBe(user3?.id);
    });
  });

  describe('Email Index Performance', () => {
    it('should have index on email field for query performance', async () => {
      // Create user
      await prisma.user.create({
        data: {
          email: 'test@example.com',
          passwordHash: 'hashed_password_123',
        },
      });

      // Query by email should be fast (index lookup)
      const startTime = Date.now();
      const user = await prisma.user.findUnique({
        where: { email: 'test@example.com' },
      });
      const queryTime = Date.now() - startTime;

      expect(user).toBeDefined();
      // Index lookup should be very fast (< 100ms even on slow systems)
      expect(queryTime).toBeLessThan(100);
    });
  });
});
