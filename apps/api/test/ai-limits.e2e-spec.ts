import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { aiUsageSchema } from '@easy-reachout-ai/shared';
import { ProviderFetch } from '../src/ai/adapters/provider-fetch';
import { AiCatalogService } from '../src/ai/catalog/ai-catalog.service';
import { KeyVaultService } from '../src/ai/crypto/key-vault.service';
import { AiLimitsService } from '../src/ai/limits/ai-limits.service';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { withoutAuthLimits } from './auth-limits';
import { findCookie } from './cookies';

const BUDGET = 1_000_000; // of the free plan
const COST = 200; // of one FAST call: 1000 tokens in, 200 out

describe('AI limits (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const period = () => new Date().toISOString().slice(0, 7);

  const providerFetch = jest.fn(
    async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: 'stop',
              message: { role: 'assistant', content: 'ok' },
            },
          ],
          usage: {
            prompt_tokens: 1000,
            completion_tokens: 200,
            total_tokens: 1200,
          },
        }),
        { headers: { 'content-type': 'application/json' } },
      ),
  );

  const clear = async () => {
    await prisma.user.deleteMany({});
    await prisma.aiRequest.deleteMany({});
    await prisma.aiCredential.deleteMany({});
  };
  // A new app per test, because today's spend is cached.
  beforeEach(async () => {
    const moduleRef = await withoutAuthLimits(
      Test.createTestingModule({ imports: [AppModule] }),
    )
      .overrideProvider(ProviderFetch)
      .useValue({ fetch: providerFetch })
      .compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    prisma = app.get(PrismaService);
    await clear();
    providerFetch.mockClear();
    await addKey({ ownerType: 'PLATFORM', isActive: true });
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await clear();
    await app.close();
  });

  const addKey = (data: {
    ownerType: 'USER' | 'PLATFORM';
    userId?: string;
    isActive?: boolean;
  }) =>
    prisma.aiCredential.create({
      data: {
        ...data,
        providerId: 'openrouter',
        label: 'Test',
        last4: 'wxyz',
        ...app.get(KeyVaultService).encrypt('sk-test-key-0000000000wxyz'),
      },
    });

  const setEnv = (name: string, value: unknown) => {
    const config = app.get(ConfigService);
    const get = config.get.bind(config) as (...args: any[]) => unknown;
    jest
      .spyOn(config, 'get')
      .mockImplementation((...args: any[]) =>
        args[0] === name ? value : get(...args),
      );
  };

  async function signIn(email = 'limits@example.com') {
    const credentials = { email, password: 'Password123' };
    const http = () => request(app.getHttpServer());
    await http().post('/auth/register').send(credentials).expect(201);
    const login = await http().post('/auth/login').send(credentials);
    const cookie = findCookie(login, 'accessToken');
    const { id } = await prisma.user.findUniqueOrThrow({ where: { email } });
    return {
      id,
      ping: () => http().post('/ai/debug/ping').set('Cookie', cookie),
      usage: async () => {
        const response = await http().get('/ai/usage').set('Cookie', cookie);
        return aiUsageSchema.parse(response.body);
      },
      setSpent: (platformSpentMicroUsd: number, month = period()) =>
        prisma.aiUsagePeriod.create({
          data: { userId: id, period: month, platformSpentMicroUsd },
        }),
    };
  }

  async function useOwnKey(userId: string) {
    const key = await addKey({ ownerType: 'USER', userId });
    const model = app
      .get(AiCatalogService)
      .getModels('openrouter')
      .find((m) => m.tier === 'FAST')!;
    await prisma.userAiSettings.create({ data: { userId, mode: 'BYOK' } });
    await prisma.userModelChoice.create({
      data: {
        userId,
        tier: 'FAST',
        credentialId: key.id,
        modelId: model.id,
      },
    });
  }

  it('shows usage to signed-in users only', async () => {
    await request(app.getHttpServer()).get('/ai/usage').expect(401);
  });

  it('adds up what calls cost, also when they run at once', async () => {
    const user = await signIn();
    const other = await signIn('other@example.com');
    const nothing = {
      period: period(),
      spentMicroUsd: 0,
      budgetMicroUsd: BUDGET,
      requestCount: 0,
    };
    expect(await user.usage()).toEqual(nothing);

    const responses = await Promise.all(
      Array.from({ length: 8 }, () => user.ping()),
    );

    expect(responses.map((r) => r.status)).toEqual(Array(8).fill(200));
    expect(await user.usage()).toEqual({
      ...nothing,
      spentMicroUsd: 8 * COST,
      requestCount: 8,
    });
    expect(await other.usage()).toEqual(nothing);
  });

  it('blocks a user who reached the budget with 402', async () => {
    const user = await signIn();
    await user.setSpent(BUDGET - 1);
    await user.ping().expect(200); // the last one may go over

    const response = await user.ping().expect(402);

    expect(response.body).toMatchObject({
      statusCode: 402,
      code: 'LIMIT_REACHED',
    });
    expect(providerFetch).toHaveBeenCalledTimes(1);
    expect(await prisma.aiRequest.count()).toBe(1);
    expect((await user.usage()).spentMicroUsd).toBe(BUDGET - 1 + COST);
  });

  it('ignores what was spent in another month', async () => {
    const user = await signIn();
    await user.setSpent(BUDGET, '2020-01');
    await user.ping().expect(200);
  });

  it('neither blocks nor charges users on their own key', async () => {
    const user = await signIn();
    await user.setSpent(BUDGET);
    await useOwnKey(user.id);
    setEnv('PLATFORM_AI_ENABLED', false);

    await user.ping().expect(200);

    expect(await prisma.aiRequest.findMany()).toEqual([
      expect.objectContaining({ payer: 'USER', costMicroUsd: COST }),
    ]);
    expect((await user.usage()).spentMicroUsd).toBe(BUDGET);
  });

  it("stops the app's AI with the kill switch", async () => {
    const user = await signIn();
    setEnv('PLATFORM_AI_ENABLED', false);

    const response = await user.ping().expect(503);

    expect(response.body.code).toBe('PLATFORM_DISABLED');
    expect(providerFetch).not.toHaveBeenCalled();
  });

  it("stops the app's AI when all users together reach the cap", async () => {
    const spend = (payer: 'USER' | 'PLATFORM', startedAt = new Date()) =>
      prisma.aiRequest.create({
        data: {
          payer,
          providerId: 'openrouter',
          purpose: 'key_check', // the only kind that needs no model
          costMicroUsd: 5_000_000,
          startedAt,
        },
      });
    const user = await signIn();
    await spend('USER');
    await spend('PLATFORM', new Date(Date.now() - 24 * 60 * 60 * 1000));
    setEnv('PLATFORM_AI_DAILY_CAP_USD', 5);
    await user.ping().expect(200);

    await spend('PLATFORM');
    await user.ping().expect(200); // today's spend is cached for a minute

    app.get(AiLimitsService)['todaysSpend'] = undefined;
    const response = await user.ping().expect(503);
    expect(response.body.code).toBe('PLATFORM_DISABLED');
  });
});
