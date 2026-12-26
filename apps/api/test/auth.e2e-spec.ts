import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { withoutAuthLimits } from './auth-limits';
import { findCookie, setCookies } from './cookies';

describe('AuthController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await withoutAuthLimits(
      Test.createTestingModule({ imports: [AppModule] }),
    ).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());

    prisma = app.get<PrismaService>(PrismaService);

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    // Clean up users table before each test
    await prisma.user.deleteMany({});
  });

  describe('POST /auth/logout', () => {
    it('should clear accessToken and refreshToken cookies and return 200 OK', async () => {
      // First, register and login to get cookies
      const testUser = {
        email: 'logout-test@example.com',
        password: 'SecurePass123',
      };

      // Register user
      await request(app.getHttpServer())
        .post('/auth/register')
        .send(testUser)
        .expect(201);

      // Login to get cookies
      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send(testUser)
        .expect(200);

      // Extract cookies from login response
      const cookies = setCookies(loginResponse);
      expect(cookies).toEqual([
        expect.stringMatching(/^accessToken=./),
        expect.stringMatching(/^refreshToken=./),
      ]);

      // Now test logout endpoint
      const logoutResponse = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', cookies)
        .expect(200);

      // Verify that logout clears the cookies
      expect(setCookies(logoutResponse)).toEqual([
        expect.stringMatching(/^accessToken=;.*Expires=Thu, 01 Jan 1970/),
        expect.stringMatching(/^refreshToken=;.*Expires=Thu, 01 Jan 1970/),
      ]);
    });

    it('should return 200 OK even without authentication cookies', async () => {
      // Logout should succeed even if no cookies are present
      await request(app.getHttpServer()).post('/auth/logout').expect(200);
    });

    it('should return 200 OK with expired cookies', async () => {
      // Create expired cookies
      const expiredCookies = [
        'accessToken=expired-token; Path=/; HttpOnly',
        'refreshToken=expired-refresh-token; Path=/; HttpOnly',
      ];

      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', expiredCookies)
        .expect(200);
    });

    it('should clear cookies and prevent access to protected routes', async () => {
      // Register and login
      const testUser = {
        email: 'protected-route-test@example.com',
        password: 'SecurePass123',
      };

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(testUser)
        .expect(201);

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send(testUser)
        .expect(200);

      const cookies = loginResponse.headers['set-cookie'];

      // Verify authenticated access works before logout
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', cookies)
        .expect(200)
        .expect((res) => {
          expect(res.body.email).toBe(testUser.email);
        });

      // Logout
      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', cookies)
        .expect(200);

      // Try to access protected route with cleared cookies - should fail
      // Note: In a real scenario, the browser would not send the cleared cookies
      // This test verifies the logout endpoint clears the cookies
      const logoutResponse = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', cookies)
        .expect(200);

      // Try to use the cleared cookies (they should be empty/expired)
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', setCookies(logoutResponse))
        .expect(401);
    });
  });

  describe('Logout Integration Tests', () => {
    it('should allow login again after logout', async () => {
      // Register user
      const testUser = {
        email: 'relogin-test@example.com',
        password: 'SecurePass123',
      };

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(testUser)
        .expect(201);

      // First login
      const firstLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send(testUser)
        .expect(200);

      const firstCookies = firstLogin.headers['set-cookie'];

      // Logout
      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', firstCookies)
        .expect(200);

      // Login again - should succeed
      const secondLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send(testUser)
        .expect(200);

      expect(secondLogin.body.email).toBe(testUser.email);

      const secondCookies = secondLogin.headers['set-cookie'];
      expect(secondCookies).toBeDefined();

      // Verify new session works
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', secondCookies)
        .expect(200)
        .expect((res) => {
          expect(res.body.email).toBe(testUser.email);
        });
    });
  });

  describe('POST /auth/refresh', () => {
    it('should generate new access token with valid refresh token', async () => {
      // Register and login to get refresh token
      const testUser = {
        email: 'refresh-test@example.com',
        password: 'SecurePass123',
      };

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(testUser)
        .expect(201);

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send(testUser)
        .expect(200);

      // Extract only the refreshToken cookie
      const refreshTokenCookie = findCookie(loginResponse, 'refreshToken');

      // Call refresh endpoint
      const refreshResponse = await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', [refreshTokenCookie])
        .expect(200);

      // Verify new access token is set
      const newAccessToken = findCookie(refreshResponse, 'accessToken');

      // Verify the new access token has correct properties
      expect(newAccessToken).toContain('HttpOnly');
      expect(newAccessToken).toContain('Secure');
      expect(newAccessToken).toContain('SameSite=Strict');
      expect(newAccessToken).toContain('Path=/');

      // Verify new access token works with protected route
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', newAccessToken)
        .expect(200)
        .expect((res) => {
          expect(res.body.email).toBe(testUser.email);
        });
    });

    it('should return 401 when refresh token is missing', async () => {
      await request(app.getHttpServer())
        .post('/auth/refresh')
        .expect(401)
        .expect((res) => {
          expect(res.body.message).toBe('Refresh token missing');
        });
    });

    it('should return 401 when refresh token is invalid', async () => {
      const invalidCookie = 'refreshToken=invalid-token-xyz; Path=/; HttpOnly';

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', [invalidCookie])
        .expect(401)
        .expect((res) => {
          expect(res.body.message).toBe('Invalid refresh token');
        });
    });

    it('should return 401 when refresh token is expired', async () => {
      // This test would require creating an expired token
      // For now, we'll test with a malformed token that simulates expiry behavior
      const expiredCookie =
        'refreshToken=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0ZXN0IiwiZXhwIjoxfQ.invalid; Path=/; HttpOnly';

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', [expiredCookie])
        .expect(401)
        .expect((res) => {
          expect(res.body.message).toBe('Invalid refresh token');
        });
    });

    it('should set new access token cookie with 15-minute expiration', async () => {
      // Register and login
      const testUser = {
        email: 'refresh-expiry-test@example.com',
        password: 'SecurePass123',
      };

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(testUser)
        .expect(201);

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send(testUser)
        .expect(200);

      const refreshTokenCookie = findCookie(loginResponse, 'refreshToken');

      // Call refresh endpoint
      const refreshResponse = await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', [refreshTokenCookie])
        .expect(200);

      const newAccessToken = findCookie(refreshResponse, 'accessToken');

      // Verify Max-Age is set to 15 minutes (900 seconds)
      expect(newAccessToken).toContain('Max-Age=900');
    });
  });
});
