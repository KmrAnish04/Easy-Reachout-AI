import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { AiSettings, aiSettingsSchema } from '@easy-reachout-ai/shared';
import { AiCatalogService } from '../src/ai/catalog/ai-catalog.service';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { withoutAuthLimits } from './auth-limits';
import { findCookie } from './cookies';

const DEFAULTS: AiSettings = {
  mode: 'PLATFORM',
  allowPlatformFallback: false,
  models: { FAST: null, SMART: null },
};

describe('/ai/settings (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let openaiModel: string;
  let anthropicModel: string;

  beforeAll(async () => {
    const moduleRef = await withoutAuthLimits(
      Test.createTestingModule({ imports: [AppModule] }),
    ).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    prisma = app.get(PrismaService);

    const catalog = app.get(AiCatalogService);
    openaiModel = catalog.getModels('openai')[0].id;
    anthropicModel = catalog.getModels('anthropic')[0].id;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await prisma.user.deleteMany({});
  });

  async function signIn(email = 'settings@example.com') {
    const credentials = { email, password: 'Password123' };
    const http = () => request(app.getHttpServer());
    await http().post('/auth/register').send(credentials).expect(201);
    const login = await http().post('/auth/login').send(credentials);
    const cookie = findCookie(login, 'accessToken');
    const { id: userId } = await prisma.user.findUniqueOrThrow({
      where: { email },
    });

    return {
      get: () => http().get('/ai/settings').set('Cookie', cookie),
      put: (body: object) =>
        http().put('/ai/settings').set('Cookie', cookie).send(body),
      removeKey: (id: string) =>
        http().delete(`/ai/credentials/${id}`).set('Cookie', cookie),
      addKey: async (providerId = 'openai') => {
        const key = await prisma.aiCredential.create({
          data: {
            ownerType: 'USER',
            userId,
            providerId,
            label: 'Mine',
            keyVersion: 1,
            last4: 'wxyz',
          },
        });
        return key.id;
      },
    };
  }

  const choose = (
    credentialId: string,
    modelId: string | null,
    customModelName: string | null = null,
  ): AiSettings => ({
    mode: 'BYOK',
    allowPlatformFallback: true,
    models: { FAST: { credentialId, modelId, customModelName }, SMART: null },
  });

  it('requires a signed-in user', async () => {
    const http = () => request(app.getHttpServer());
    await http().get('/ai/settings').expect(401);
    await http().put('/ai/settings').send(DEFAULTS).expect(401);
  });

  it('starts with the defaults', async () => {
    const user = await signIn();
    const response = await user.get().expect(200);
    expect(aiSettingsSchema.parse(response.body)).toEqual(DEFAULTS);
  });

  it('replaces the settings, for this user only', async () => {
    const user = await signIn();
    const other = await signIn('other@example.com');
    const settings = choose(await user.addKey(), openaiModel);

    expect((await user.put(settings).expect(200)).body).toEqual(settings);
    expect((await user.get()).body).toEqual(settings);
    expect((await other.get()).body).toEqual(DEFAULTS);

    await user.put(DEFAULTS).expect(200);
    expect((await user.get()).body).toEqual(DEFAULTS);
  });

  it('takes a typed model name for custom endpoints only', async () => {
    const user = await signIn();
    const custom = choose(await user.addKey('custom'), null, 'llama');
    await user.put(custom).expect(200);

    await user.put(choose(await user.addKey(), null, 'gpt')).expect(400);
    expect((await user.get()).body).toEqual(custom);
  });

  it('rejects keys that are missing, not the user’s, or not working', async () => {
    const user = await signIn();
    const other = await signIn('other@example.com');
    const id = await user.addKey();

    await user.put(choose('missing', openaiModel)).expect(400);
    await user.put(choose(await other.addKey(), openaiModel)).expect(400);
    for (const status of ['INVALID', 'REVOKED'] as const) {
      await prisma.aiCredential.update({ where: { id }, data: { status } });
      await user.put(choose(id, openaiModel)).expect(400);
    }
    expect((await user.get()).body).toEqual(DEFAULTS);
  });

  it('rejects models that are unknown, retired or another provider’s', async () => {
    const user = await signIn();
    const id = await user.addKey();

    await user.put(choose(id, 'missing')).expect(400);
    await user.put(choose(id, anthropicModel)).expect(400);

    const model = app.get(AiCatalogService).getModel(openaiModel)!;
    const { status } = model;
    model.status = 'RETIRED';
    try {
      await user.put(choose(id, openaiModel)).expect(400);
    } finally {
      model.status = status;
    }
  });

  it('rejects a malformed body', async () => {
    const user = await signIn();
    const id = await user.addKey();

    await user.put({ mode: 'BYOK' }).expect(400);
    await user.put({ ...DEFAULTS, mode: 'OTHER' }).expect(400);
    await user.put(choose(id, null)).expect(400);
    await user.put(choose(id, openaiModel, 'both')).expect(400);
  });

  it('can switch modes while the chosen key is not working', async () => {
    const user = await signIn();
    const id = await user.addKey();
    const settings = choose(id, openaiModel);
    await user.put(settings).expect(200);
    await prisma.aiCredential.update({
      where: { id },
      data: { status: 'INVALID' },
    });

    await user.put({ ...settings, mode: 'PLATFORM' }).expect(200);
  });

  it('forgets a choice when its key is removed', async () => {
    const user = await signIn();
    const id = await user.addKey();
    await user.put(choose(id, openaiModel)).expect(200);

    await user.removeKey(id).expect(204);

    expect((await user.get()).body.models.FAST).toBeNull();
  });

  it('handles two saves at once', async () => {
    const user = await signIn();
    const settings = choose(await user.addKey(), openaiModel);

    const saves = await Promise.all([1, 2, 3, 4].map(() => user.put(settings)));

    expect(saves.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    expect((await user.get()).body).toEqual(settings);
  });
});
