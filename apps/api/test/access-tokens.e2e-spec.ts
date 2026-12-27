import { Test } from '@nestjs/testing';
import {
  Controller,
  INestApplication,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import {
  accessTokenListSchema,
  CreatedAccessTokenResponse,
  createdAccessTokenSchema,
} from '@easy-reachout-ai/shared';
import {
  AccessTokenGuard,
  TokenRequest,
} from '../src/access-tokens/access-token.guard';
import { AccessTokensModule } from '../src/access-tokens/access-tokens.module';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { withoutAuthLimits } from './auth-limits';
import { findCookie } from './cookies';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Shows what the guard found. The real /mcp is tested in mcp.e2e-spec.ts. */
@Controller('who-am-i')
@UseGuards(AccessTokenGuard)
class WhoAmIController {
  @Post()
  whoAmI(@Req() req: TokenRequest) {
    return req.access;
  }
}

describe('Access tokens (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let user: Awaited<ReturnType<typeof signIn>>;

  beforeAll(async () => {
    const moduleRef = await withoutAuthLimits(
      Test.createTestingModule({
        imports: [AppModule, AccessTokensModule],
        controllers: [WhoAmIController],
      }),
    ).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    await app.listen(0);
    prisma = app.get(PrismaService);
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await prisma.user.deleteMany({});
    user = await signIn('tokens@example.com');
  });

  const http = () => request(app.getHttpServer());

  async function signIn(email: string) {
    const credentials = { email, password: 'Password123' };
    await http().post('/auth/register').send(credentials).expect(201);
    const login = await http()
      .post('/auth/login')
      .send(credentials)
      .expect(200);
    const cookie = findCookie(login, 'accessToken');

    const create = (body: object = {}) =>
      http()
        .post('/access-tokens')
        .set('Cookie', cookie)
        .send({ name: 'Claude Code', permissions: ['jobs:read'], ...body });
    return {
      create,
      created: async (body?: object) =>
        (await create(body).expect(201)).body as CreatedAccessTokenResponse,
      list: async () => {
        const { body } = await http()
          .get('/access-tokens')
          .set('Cookie', cookie)
          .expect(200);
        return accessTokenListSchema.parse(body);
      },
      revoke: (id: string) =>
        http().delete(`/access-tokens/${id}`).set('Cookie', cookie),
    };
  }

  const callWithToken = (token: string) =>
    http().post('/who-am-i').set('Authorization', `Bearer ${token}`);

  describe('creating', () => {
    it('returns the token once and stores only its hash', async () => {
      const response = await user.create().expect(201);
      const { token, ...rest } = createdAccessTokenSchema
        .strict()
        .parse(response.body);

      expect(response.headers['cache-control']).toBe('no-store');
      expect(token).toMatch(/^ero_/);
      expect(token.endsWith(rest.last4)).toBe(true);
      expect(await user.list()).toEqual([rest]);
      const rows = JSON.stringify(await prisma.accessToken.findMany());
      expect(rows).not.toContain(token);
      expect(rows).not.toContain(token.slice(4));
    });

    it('never lists the token or its hash', async () => {
      await user.created();

      const [item] = await user.list();

      expect(Object.keys(item).sort()).toEqual([
        'createdAt',
        'expiresAt',
        'id',
        'last4',
        'lastUsedAt',
        'name',
        'permissions',
      ]);
    });

    it.each([
      [undefined, 90],
      [7, 7],
    ])(
      'with expiresInDays %s it lasts %i days',
      async (expiresInDays, days) => {
        const { expiresAt } = await user.created({ expiresInDays });

        const left = new Date(expiresAt).getTime() - Date.now();
        expect(Math.abs(left - days * DAY_MS)).toBeLessThan(60_000);
      },
    );

    it.each([
      ['no name', { name: ' ' }],
      ['no permissions', { permissions: [] }],
      ['an unknown permission', { permissions: ['jobs:delete'] }],
      ['no expiry', { expiresInDays: null }],
      ['too long an expiry', { expiresInDays: 366 }],
      ['an expiry in the past', { expiresInDays: 0 }],
      ['an unknown field', { userId: 'someone-else' }],
    ])('refuses %s', async (_name, body) => {
      await user.create(body).expect(400);

      expect(await user.list()).toEqual([]);
    });
  });

  describe('using a token', () => {
    it('acts as its user, with its permissions', async () => {
      const { id, token } = await user.created({
        permissions: ['jobs:read', 'jobs:write', 'jobs:read'],
      });

      const { body } = await callWithToken(token).expect(201);

      expect(body).toEqual({
        user: { id: expect.any(String), email: 'tokens@example.com' },
        tokenId: id,
        permissions: ['jobs:read', 'jobs:write'],
      });
    });

    it('saves when it was last used, at most once a minute', async () => {
      const { id, token } = await user.created();
      const lastUsed = async () => (await user.list())[0].lastUsedAt;
      expect(await lastUsed()).toBeNull();

      await callWithToken(token).expect(201);
      const first = await lastUsed();
      expect(first).not.toBeNull();
      await callWithToken(token).expect(201);
      expect(await lastUsed()).toBe(first);

      const old = new Date(Date.now() - 2 * 60_000);
      await prisma.accessToken.update({
        where: { id },
        data: { lastUsedAt: old },
      });
      await callWithToken(token).expect(201);
      expect(new Date((await lastUsed())!).getTime()).toBeGreaterThan(
        old.getTime(),
      );
    });

    it('drops permissions that no longer exist', async () => {
      const { id, token } = await user.created();
      await prisma.accessToken.update({
        where: { id },
        data: { permissions: ['jobs:read', 'jobs:retired'] },
      });

      const { body } = await callWithToken(token).expect(201);

      expect(body.permissions).toEqual(['jobs:read']);
    });
  });

  describe('rejecting', () => {
    const expectRejected = async (call: request.Test) => {
      const { body, headers } = await call.expect(401);
      expect(body.message).toBe('Invalid or expired access token');
      expect(headers['www-authenticate']).toBe('Bearer');
    };

    it('a missing token', () => expectRejected(http().post('/who-am-i')));

    it('a wrong token', async () => {
      const { token } = await user.created();

      await expectRejected(callWithToken(`${token}x`));
      await expectRejected(callWithToken(`ero_${'a'.repeat(43)}`));
    });

    it('an expired token', async () => {
      const { id, token } = await user.created();
      await prisma.accessToken.update({
        where: { id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      await expectRejected(callWithToken(token));
      // Still listed, so the user can see why it stopped working.
      expect(await user.list()).toHaveLength(1);
    });

    it('a revoked token, at once', async () => {
      const { id, token } = await user.created();
      await callWithToken(token).expect(201);

      await user.revoke(id).expect(204);

      await expectRejected(callWithToken(token));
    });

    it('the token of a deleted user', async () => {
      const { token } = await user.created();
      await prisma.user.deleteMany({});

      await expectRejected(callWithToken(token));
    });

    it('the normal login', async () => {
      const credentials = {
        email: 'tokens@example.com',
        password: 'Password123',
      };
      const login = await http().post('/auth/login').send(credentials);
      const cookie = findCookie(login, 'accessToken');
      const jwt = cookie.split(';')[0].split('=')[1];

      await expectRejected(http().post('/who-am-i').set('Cookie', cookie));
      await expectRejected(callWithToken(jwt));
    });
  });

  it.each([
    ['get', '/jobs'],
    ['post', '/jobs'],
    ['get', '/access-tokens'],
    ['post', '/access-tokens'],
    ['get', '/auth/me'],
  ] as const)('a token does not work on %s %s', async (method, path) => {
    const { token } = await user.created({
      permissions: ['jobs:read', 'jobs:write'],
    });
    const body = { name: 'x', title: 'x', permissions: ['jobs:read'] };

    await http()
      [method](path)
      .set('Authorization', `Bearer ${token}`)
      .send(body)
      .expect(401);
    await http()
      [method](path)
      .set('Cookie', `accessToken=${token}`)
      .send(body)
      .expect(401);
  });

  describe('revoking', () => {
    it('hides the token but keeps its row', async () => {
      const { id } = await user.created();

      await user.revoke(id).expect(204);

      expect(await user.list()).toEqual([]);
      expect(await prisma.accessToken.count({ where: { id } })).toBe(1);
      await user.revoke(id).expect(404);
    });

    it("can't see or revoke another user's token", async () => {
      const { id, token } = await user.created();
      const other = await signIn('other@example.com');

      expect(await other.list()).toEqual([]);
      await other.revoke(id).expect(404);

      await callWithToken(token).expect(201);
    });
  });
});
