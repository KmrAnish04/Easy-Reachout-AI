import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { HealthRepository } from './prisma/health.repository';

describe('AppController', () => {
  let controller: AppController;
  const health = { ping: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [{ provide: HealthRepository, useValue: health }],
    }).compile();

    controller = module.get<AppController>(AppController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getHealth', () => {
    it('should return status ok', async () => {
      const result = await controller.getHealth();
      expect(result).toEqual({ status: 'ok' });
    });

    it('should fail when the database is unreachable', async () => {
      health.ping.mockRejectedValueOnce(new Error('unreachable'));
      await expect(controller.getHealth()).rejects.toThrow('unreachable');
    });
  });
});
