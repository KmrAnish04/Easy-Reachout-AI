import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { aiCredentialListSchema } from '@easy-reachout-ai/shared';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { HostResolver } from '../src/ai/credentials/host-resolver';
import { ProviderHttp } from '../src/ai/credentials/provider-http';

// Needs a migrated database with the catalog synced (`ai:sync-catalog`).
const GOOD_KEY = 'sk-test-good-key-000000000000wxyz';
const BAD_KEY = 'sk-test-fake-key-000000000000abcd';

describe('/ai/credentials (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  // What the mocked provider does next; by default it accepts GOOD_KEY only.
  let providerStatus: number | 'network-error' | null = null;

  const providerGet = jest.fn(
    async (_url: URL, headers: Record<string, string>) => {
      if (providerStatus === 'network-error') throw new Error('ECONNRESET');
      const accepted = headers.authorization === `Bearer ${GOOD_KEY}`;
      return { status: providerStatus ?? (accepted ? 200 : 401), body: '' };
    },
  );

  beforeAll(async () => {
    const hosts = new HostResolver();
    hosts.resolve = async (hostname) => [
      {
        address: hostname === 'localhost' ? '127.0.0.1' : '8.8.8.8',
        family: 4,
      },
    ];

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ProviderHttp)
      .useValue({ get: providerGet })
      .overrideProvider(HostResolver)
      .useValue(hosts)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await prisma.user.deleteMany({});
    providerStatus = null;
    providerGet.mockClear();
  });

  async function signIn(email = 'keys@example.com') {
    const credentials = { email, password: 'Password123' };
    const http = request(app.getHttpServer());
    await http.post('/auth/register').send(credentials).expect(201);
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send(credentials)
      .expect(200);
    const cookie = (login.headers['set-cookie'] as unknown as string[]).find(
      (c) => c.startsWith('accessToken='),
    )!;

    const server = () => app.getHttpServer();
    return {
      list: () =>
        request(server()).get('/ai/credentials').set('Cookie', cookie),
      add: (body: object = {}) =>
        request(server())
          .post('/ai/credentials')
          .set('Cookie', cookie)
          .send({
            providerId: 'openai',
            apiKey: GOOD_KEY,
            label: 'Mine',
            ...body,
          }),
      verify: (id: string) =>
        request(server())
          .post(`/ai/credentials/${id}/verify`)
          .set('Cookie', cookie),
      remove: (id: string) =>
        request(server()).delete(`/ai/credentials/${id}`).set('Cookie', cookie),
    };
  }

  it('requires a signed-in user', async () => {
    const http = () => request(app.getHttpServer());
    await http().get('/ai/credentials').expect(401);
    await http().post('/ai/credentials').send({}).expect(401);
    await http().post('/ai/credentials/x/verify').expect(401);
    await http().delete('/ai/credentials/x').expect(401);
  });

  it('saves a working key encrypted and shows only last4', async () => {
    const user = await signIn();

    const created = await user.add().expect(201);
    expect(created.body).toMatchObject({ status: 'ACTIVE', last4: 'wxyz' });

    const listed = await user.list().expect(200);
    expect(aiCredentialListSchema.parse(listed.body)).toHaveLength(1);
    expect(JSON.stringify([created.body, listed.body])).not.toContain(GOOD_KEY);

    const row = await prisma.aiCredential.findUniqueOrThrow({
      where: { id: created.body.id },
    });
    expect(Buffer.from(row.encryptedKey!).toString()).not.toContain(GOOD_KEY);

    const checks = await prisma.aiRequest.findMany();
    expect(checks).toEqual([
      expect.objectContaining({
        purpose: 'key_check',
        status: 'SUCCEEDED',
        payer: 'USER',
        httpStatus: 200,
        credentialId: created.body.id,
      }),
    ]);
  });

  it('does not save a rejected key', async () => {
    const user = await signIn();

    const response = await user.add({ apiKey: BAD_KEY }).expect(400);

    expect(JSON.stringify(response.body)).not.toContain(BAD_KEY);
    expect((await user.list()).body).toEqual([]);
    expect(await prisma.aiRequest.findMany()).toEqual([
      expect.objectContaining({
        status: 'FAILED',
        errorType: 'AUTH',
        httpStatus: 401,
        credentialId: null,
      }),
    ]);
  });

  it.each(['https://localhost', 'https://169.254.169.254', 'http://a.example'])(
    'rejects the base URL %s without calling it',
    async (baseUrl) => {
      const user = await signIn();

      await user.add({ providerId: 'custom', baseUrl }).expect(400);

      expect(providerGet).not.toHaveBeenCalled();
      expect((await user.list()).body).toEqual([]);
    },
  );

  it('saves a custom endpoint key with its base URL', async () => {
    const user = await signIn();

    const created = await user
      .add({ providerId: 'custom', baseUrl: 'https://llm.example.com/v1/' })
      .expect(201);

    expect(created.body.baseUrl).toBe('https://llm.example.com/v1');
    expect(providerGet.mock.calls[0][0].href).toBe(
      'https://llm.example.com/v1/models',
    );
  });

  it('validates the provider, base URL and body', async () => {
    const user = await signIn();

    await user.add({ providerId: 'nope' }).expect(400);
    await user.add({ providerId: 'custom' }).expect(400);
    await user.add({ baseUrl: 'https://llm.example.com' }).expect(400);
    await user.add({ apiKey: 'short' }).expect(400);

    expect(providerGet).not.toHaveBeenCalled();
  });

  it('marks a key INVALID when verification is rejected', async () => {
    const user = await signIn();
    const { id } = (await user.add()).body;

    providerStatus = 401;
    const rejected = await user.verify(id).expect(200);
    expect(rejected.body.status).toBe('INVALID');
    expect(rejected.body.lastError).toContain('401');

    providerStatus = null;
    const restored = await user.verify(id).expect(200);
    expect(restored.body).toMatchObject({ status: 'ACTIVE', lastError: null });
  });

  it('leaves the status alone when the provider is unreachable', async () => {
    const user = await signIn();
    const { id } = (await user.add()).body;

    providerStatus = 'network-error';
    await user.verify(id).expect(502);
    await user.add().expect(502);

    const listed = (await user.list()).body;
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ status: 'ACTIVE', lastError: null });
  });

  it('destroys the stored key on delete', async () => {
    const user = await signIn();
    const { id } = (await user.add()).body;

    await user.remove(id).expect(204);

    expect((await user.list()).body).toEqual([]);
    await user.verify(id).expect(404);
    expect(
      await prisma.aiCredential.findUniqueOrThrow({ where: { id } }),
    ).toMatchObject({
      status: 'REVOKED',
      encryptedKey: null,
      iv: null,
      authTag: null,
    });
  });

  it("hides other users' keys", async () => {
    const owner = await signIn('owner@example.com');
    const other = await signIn('other@example.com');
    const { id } = (await owner.add()).body;

    expect((await other.list()).body).toEqual([]);
    await other.verify(id).expect(404);
    await other.remove(id).expect(404);
    expect((await owner.list()).body[0].status).toBe('ACTIVE');
  });

  it('allows 10 add or verify calls per user per hour', async () => {
    const user = await signIn();
    const { id } = (await user.add()).body;
    for (let i = 0; i < 9; i++) await user.verify(id).expect(200);

    await user.verify(id).expect(429);
    await user.add().expect(429);
    await user.list().expect(200);

    const other = await signIn('other@example.com');
    await other.add().expect(201);
  });
});
