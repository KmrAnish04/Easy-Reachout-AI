import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setCookies } from './cookies';

const password = 'Password123';

describe('login security (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  // A new app each time, since it keeps the attempt counts in memory.
  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.set('trust proxy', 1); // so tests can choose the client's address
    app.use(cookieParser());
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany({});
  });

  afterEach(() => app.close());

  const send = (path: string, body: object, address = '203.0.113.1') =>
    request(app.getHttpServer())
      .post(path)
      .set('X-Forwarded-For', address)
      .send(body);

  const register = (email: string) =>
    send('/auth/register', { email, password }).expect(201);

  const login = async (email: string) => {
    const response = await send('/auth/login', { email, password }).expect(200);
    return setCookies(response).map((cookie) => cookie.split(';')[0]);
  };

  const me = (cookies: string[]) =>
    request(app.getHttpServer()).get('/auth/me').set('Cookie', cookies);
  const refresh = (cookies: string[]) =>
    request(app.getHttpServer()).post('/auth/refresh').set('Cookie', cookies);
  const logout = (cookies: string[]) =>
    request(app.getHttpServer()).post('/auth/logout').set('Cookie', cookies);

  describe('sessions', () => {
    it('stops copied tokens from working after logout', async () => {
      await register('a@example.com');
      const cookies = await login('a@example.com');
      await me(cookies).expect(200);
      await refresh(cookies).expect(200);

      await logout(cookies).expect(200);

      await me(cookies).expect(401);
      await refresh(cookies).expect(401);
    });

    it('leaves other devices signed in', async () => {
      await register('a@example.com');
      const laptop = await login('a@example.com');
      const phone = await login('a@example.com');

      await logout(laptop).expect(200);

      await me(phone).expect(200);
      await refresh(phone).expect(200);
    });

    it('ends the session when only the refresh token is left', async () => {
      await register('a@example.com');
      const cookies = await login('a@example.com');

      await logout(cookies.filter((c) => c.startsWith('refreshToken='))).expect(
        200,
      );

      await me(cookies).expect(401);
    });

    it('rejects a session past its end, and clears it at the next login', async () => {
      await register('a@example.com');
      const cookies = await login('a@example.com');
      await prisma.session.updateMany({ data: { expiresAt: new Date(0) } });

      await me(cookies).expect(401);
      await refresh(cookies).expect(401);

      await login('a@example.com');
      expect(await prisma.session.count()).toBe(1);
    });
  });

  describe('limits', () => {
    const guess = (email: unknown, address?: string) =>
      send('/auth/login', { email, password: 'wrong-guess' }, address);

    it('allows 10 logins to one account in 15 minutes', async () => {
      await register('a@example.com');
      await register('b@example.com');
      for (let i = 0; i < 10; i++) await guess('a@example.com').expect(401);

      // Even with the right password, or the email spelled differently.
      const blocked = await send('/auth/login', {
        email: 'A@Example.com',
        password,
      }).expect(429);
      expect(blocked.body.message).toBe(
        'Too many attempts. Please try again in 15 minutes.',
      );

      // Another account, and the same account from elsewhere, still work.
      await login('b@example.com');
      await send(
        '/auth/login',
        { email: 'a@example.com', password },
        '203.0.113.2',
      ).expect(200);
    });

    it('allows 50 logins from one address in 15 minutes', async () => {
      // Not emails, so they're refused before any slow hashing.
      for (let i = 0; i < 50; i++) await guess(`nobody-${i}`).expect(400);

      await guess('a@example.com').expect(429);
      await guess('a@example.com', '203.0.113.2').expect(401);
    });

    it.each([[undefined], [null], [{ a: 1 }], [['a@example.com']]])(
      'handles %j as an email',
      (email) => guess(email).expect(400),
    );

    it('allows 20 registrations from one address in an hour', async () => {
      const attempt = (address?: string) =>
        send('/auth/register', { email: 'x', password: 'short' }, address);
      for (let i = 0; i < 20; i++) await attempt().expect(400);

      const blocked = await attempt().expect(429);
      expect(blocked.body.message).toContain('try again in 60 minutes');
      await attempt('203.0.113.2').expect(400);
    });
  });
});
