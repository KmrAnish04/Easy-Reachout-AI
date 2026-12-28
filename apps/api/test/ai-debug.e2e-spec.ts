import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { ProviderFetch } from '../src/ai/adapters/provider-fetch';
import { AiCatalogService } from '../src/ai/catalog/ai-catalog.service';
import { KeyVaultService } from '../src/ai/crypto/key-vault.service';
import { AiRequestsReaper } from '../src/ai/requests/ai-requests.reaper';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { withoutAuthLimits } from './auth-limits';
import { findCookie } from './cookies';

const API_KEY = 'sk-test-good-key-000000000000wxyz';

describe('/ai/debug/ping (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let providerStatus: number;

  const providerFetch = jest.fn(
    async (_url: string, _init: RequestInit) =>
      new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: 'stop',
              message: { role: 'assistant', content: 'ok' },
            },
          ],
          usage: { prompt_tokens: 11, completion_tokens: 2, total_tokens: 13 },
        }),
        {
          status: providerStatus,
          headers: { 'content-type': 'application/json' },
        },
      ),
  );

  beforeAll(async () => {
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
  });

  const clear = async () => {
    await prisma.user.deleteMany({});
    await prisma.aiRequest.deleteMany({});
    await prisma.aiCredential.deleteMany({});
  };
  beforeEach(async () => {
    await clear();
    providerStatus = 200;
    providerFetch.mockClear();
  });
  afterAll(async () => {
    await clear();
    await app.close();
  });

  const addKey = (data: {
    ownerType: 'USER' | 'PLATFORM';
    providerId: string;
    userId?: string;
    baseUrl?: string;
    isActive?: boolean;
  }) =>
    prisma.aiCredential.create({
      data: {
        ...data,
        label: 'Test',
        last4: 'wxyz',
        ...app.get(KeyVaultService).encrypt(API_KEY),
      },
    });

  async function signIn() {
    const credentials = { email: 'ping@example.com', password: 'Password123' };
    const http = () => request(app.getHttpServer());
    await http().post('/auth/register').send(credentials).expect(201);
    const login = await http().post('/auth/login').send(credentials);
    const cookie = findCookie(login, 'accessToken');
    const { id } = await prisma.user.findUniqueOrThrow({
      where: { email: credentials.email },
    });
    return {
      id,
      ping: (body?: object) =>
        http().post('/ai/debug/ping').set('Cookie', cookie).send(body),
    };
  }

  it('requires a signed-in user', async () => {
    await request(app.getHttpServer()).post('/ai/debug/ping').expect(401);
  });

  it("pings on the app's key and records the cost", async () => {
    const key = await addKey({
      ownerType: 'PLATFORM',
      providerId: 'openrouter',
      isActive: true,
    });
    const user = await signIn();

    const response = await user.ping({ tier: 'SMART' }).expect(200);

    expect(response.body).toEqual({ reply: 'ok' });
    const [url, init] = providerFetch.mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    const model = app
      .get(AiCatalogService)
      .getModels('openrouter')
      .find((m) => m.tier === 'SMART')!;
    expect(JSON.parse(String(init.body)).model).toBe(model.apiModelId);
    expect(await prisma.aiRequest.findMany()).toEqual([
      expect.objectContaining({
        userId: user.id,
        credentialId: key.id,
        payer: 'PLATFORM',
        purpose: 'debug_ping',
        modelId: model.id,
        status: 'SUCCEEDED',
        inputTokens: 11,
        outputTokens: 2,
        costMicroUsd: expect.any(Number),
        priceId: model.price!.id,
      }),
    ]);
  });

  it("pings on the user's own endpoint", async () => {
    const user = await signIn();
    const key = await addKey({
      ownerType: 'USER',
      userId: user.id,
      providerId: 'custom',
      baseUrl: 'https://llm.example.com/v1',
    });
    await prisma.userAiSettings.create({
      data: { userId: user.id, mode: 'BYOK' },
    });
    await prisma.userModelChoice.create({
      data: {
        userId: user.id,
        tier: 'FAST',
        credentialId: key.id,
        customModelName: 'llama',
      },
    });

    await user.ping().expect(200);

    expect(providerFetch.mock.calls[0][0]).toBe(
      'https://llm.example.com/v1/chat/completions',
    );
    expect(await prisma.aiRequest.findMany()).toEqual([
      expect.objectContaining({
        payer: 'USER',
        customModelName: 'llama',
        modelId: null,
        status: 'SUCCEEDED',
        costMicroUsd: null,
      }),
    ]);
  });

  it('records a rejected key and leaves its status alone', async () => {
    const key = await addKey({
      ownerType: 'PLATFORM',
      providerId: 'openai',
      isActive: true,
    });
    const user = await signIn();
    providerStatus = 401;

    const response = await user.ping().expect(502);

    expect(response.body).toMatchObject({ statusCode: 502, code: 'AUTH' });
    expect(await prisma.aiRequest.findMany()).toEqual([
      expect.objectContaining({
        status: 'FAILED',
        errorType: 'AUTH',
        httpStatus: 401,
      }),
    ]);
    const saved = await prisma.aiCredential.findUniqueOrThrow({
      where: { id: key.id },
    });
    expect(saved.status).toBe('ACTIVE');
  });

  it('explains why there is nothing to run on', async () => {
    const user = await signIn();
    expect((await user.ping().expect(503)).body.code).toBe('PLATFORM_DISABLED');

    await prisma.userAiSettings.create({
      data: { userId: user.id, mode: 'BYOK' },
    });
    expect((await user.ping().expect(409)).body.code).toBe('NO_KEY');
    expect(await prisma.aiRequest.count()).toBe(0);
  });

  it('rejects a malformed body', async () => {
    const user = await signIn();
    await user.ping({ tier: 'HUGE' }).expect(400);
  });

  it('does not exist in production', async () => {
    const user = await signIn();
    const config = app.get(ConfigService);
    const get = config.get.bind(config) as (...args: any[]) => unknown;
    const spy = jest
      .spyOn(config, 'get')
      .mockImplementation((...args: any[]) =>
        args[0] === 'NODE_ENV' ? 'production' : get(...args),
      );
    await user.ping().expect(404);
    spy.mockRestore();
  });

  it('closes requests that were left pending for 10 minutes', async () => {
    const start = (minutesAgo: number) =>
      prisma.aiRequest.create({
        data: {
          payer: 'PLATFORM',
          providerId: 'openai',
          purpose: 'key_check',
          startedAt: new Date(Date.now() - minutesAgo * 60_000),
        },
      });
    const old = await start(11);
    const recent = await start(9);

    await app.get(AiRequestsReaper).reap();

    const find = (id: string) =>
      prisma.aiRequest.findUniqueOrThrow({ where: { id } });
    expect(await find(old.id)).toMatchObject({
      status: 'FAILED',
      errorType: 'UNKNOWN',
      finishedAt: expect.any(Date),
    });
    expect((await find(recent.id)).status).toBe('PENDING');
  });
});
