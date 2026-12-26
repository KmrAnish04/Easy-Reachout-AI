import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiLimitsService, SPEND_CACHE_MS } from './ai-limits.service';
import { AiUsageRepository } from './ai-usage.repository';

describe('AiLimitsService', () => {
  const env = { PLATFORM_AI_ENABLED: true, PLATFORM_AI_DAILY_CAP_USD: 2.5 };
  const sum = jest.fn<Promise<number>, [Date]>();
  const findForUser = jest.fn();
  let limits: AiLimitsService;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-31T23:59:30Z') });
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    sum.mockReset();
    findForUser.mockReset();
    env.PLATFORM_AI_ENABLED = true;
    limits = new AiLimitsService(
      {
        sumPlatformSpendSince: sum,
        findForUser,
      } as unknown as AiUsageRepository,
      {
        get: (name: keyof typeof env) => env[name],
      } as unknown as ConfigService<any, true>,
    );
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each([
    [2_499_999, true],
    [2_500_000, false],
    [2_500_001, false],
  ])('after %i micro-USD today, available is %s', async (spent, available) => {
    sum.mockResolvedValue(spent);
    expect(await limits.isPlatformAvailable()).toBe(available);
    expect(sum).toHaveBeenCalledWith(new Date('2026-12-31T00:00:00Z'));
  });

  it('is unavailable when switched off, whatever was spent', async () => {
    env.PLATFORM_AI_ENABLED = false;
    sum.mockResolvedValue(0);
    expect(await limits.isPlatformAvailable()).toBe(false);
  });

  it("keeps today's spend for a minute", async () => {
    jest.setSystemTime(new Date('2026-12-31T12:00:00Z'));
    sum.mockResolvedValueOnce(0).mockResolvedValue(3_000_000);
    expect(await limits.isPlatformAvailable()).toBe(true);
    jest.advanceTimersByTime(SPEND_CACHE_MS - 1);
    expect(await limits.isPlatformAvailable()).toBe(true);
    jest.advanceTimersByTime(1);
    expect(await limits.isPlatformAvailable()).toBe(false);
  });

  it('starts again at midnight UTC', async () => {
    sum.mockResolvedValueOnce(3_000_000).mockResolvedValue(0);
    expect(await limits.isPlatformAvailable()).toBe(false);
    jest.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    expect(await limits.isPlatformAvailable()).toBe(true);
    expect(sum).toHaveBeenLastCalledWith(new Date('2027-01-01T00:00:00Z'));
  });

  it.each([
    [999_999n, true],
    [1_000_000n, false],
    [1_000_001n, false],
  ])('after %s of 1000000, has budget left: %s', async (spent, left) => {
    findForUser.mockResolvedValue({
      spentMicroUsd: spent,
      budgetMicroUsd: 1_000_000n,
    });
    expect(await limits.hasBudgetLeft('user')).toBe(left);
    expect(findForUser).toHaveBeenCalledWith('user', '2026-12');
  });
});
