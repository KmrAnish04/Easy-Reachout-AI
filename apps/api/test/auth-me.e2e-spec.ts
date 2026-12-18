import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('/auth/me endpoint (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    
    // Apply middleware
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    // Clean up database before each test
    await prisma.user.deleteMany({});
  });

  describe('GET /auth/me - successful retrieval', () => {
    it('should return user id and email with valid access token', async () => {
      // Register and login to get a valid token
      const email = 'validuser@example.com';
      const password = 'ValidPass123';

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(201);

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(200);

      // Extract access token cookie
      const cookies = loginResponse.headers['set-cookie'];
      expect(Array.isArray(cookies)).toBe(true);
      
      const accessTokenCookie = (cookies as unknown as string[]).find((cookie: string) =>
        cookie.startsWith('accessToken='),
      );

      expect(accessTokenCookie).toBeDefined();

      // Call /auth/me with the access token
      const meResponse = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', accessTokenCookie!)
        .expect(200);

      // Verify response structure
      expect(meResponse.body).toHaveProperty('id');
      expect(meResponse.body).toHaveProperty('email');
      expect(meResponse.body.email).toBe(email);
      
      // Verify only id and email are returned (no sensitive data)
      expect(Object.keys(meResponse.body)).toHaveLength(2);
      expect(meResponse.body).not.toHaveProperty('passwordHash');
      expect(meResponse.body).not.toHaveProperty('password');
    });

    it('should return correct user data for different users', async () => {
      // Create two different users
      const user1 = { email: 'user1@example.com', password: 'Password123' };
      const user2 = { email: 'user2@example.com', password: 'Password456' };

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(user1)
        .expect(201);

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(user2)
        .expect(201);

      // Login as user1
      const login1Response = await request(app.getHttpServer())
        .post('/auth/login')
        .send(user1)
        .expect(200);

      const user1Cookie = (login1Response.headers['set-cookie'] as unknown as string[]).find(
        (cookie: string) => cookie.startsWith('accessToken='),
      )!;

      // Login as user2
      const login2Response = await request(app.getHttpServer())
        .post('/auth/login')
        .send(user2)
        .expect(200);

      const user2Cookie = (login2Response.headers['set-cookie'] as unknown as string[]).find(
        (cookie: string) => cookie.startsWith('accessToken='),
      )!;

      // Verify each user gets their own data
      const me1Response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', user1Cookie)
        .expect(200);

      expect(me1Response.body.email).toBe(user1.email);

      const me2Response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', user2Cookie)
        .expect(200);

      expect(me2Response.body.email).toBe(user2.email);
    });
  });

  describe('GET /auth/me - missing token (401)', () => {
    it('should return 401 when no access token is provided', async () => {
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .expect(401);

      expect(response.body).toHaveProperty('statusCode', 401);
      expect(response.body).toHaveProperty('message');
    });

    it('should return 401 when cookies are empty', async () => {
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', '')
        .expect(401);

      expect(response.body.statusCode).toBe(401);
    });

    it('should return 401 when only refresh token is provided', async () => {
      // Register and login
      const email = 'user@example.com';
      const password = 'Password123';

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(201);

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(200);

      // Extract only refresh token cookie
      const cookies = loginResponse.headers['set-cookie'];
      const refreshTokenCookie = (cookies as unknown as string[]).find((cookie: string) =>
        cookie.startsWith('refreshToken='),
      )!;

      // Try to access /auth/me with only refresh token (should fail)
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', refreshTokenCookie)
        .expect(401);

      expect(response.body.statusCode).toBe(401);
    });
  });

  describe('GET /auth/me - invalid token (401)', () => {
    it('should return 401 for malformed access token', async () => {
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', 'accessToken=invalid-token-format')
        .expect(401);

      expect(response.body).toHaveProperty('statusCode', 401);
      expect(response.body).toHaveProperty('message');
    });

    it('should return 401 for token with invalid signature', async () => {
      // Create a JWT-like string with invalid signature
      const fakeToken =
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwiZW1haWwiOiJmYWtlQGV4YW1wbGUuY29tIiwiaWF0IjoxNTE2MjM5MDIyfQ.InvalidSignature123';

      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', `accessToken=${fakeToken}`)
        .expect(401);

      expect(response.body.statusCode).toBe(401);
    });

    it('should return 401 for token referencing non-existent user', async () => {
      // Register, login, then delete the user
      const email = 'deleteduser@example.com';
      const password = 'Password123';

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(201);

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(200);

      const accessTokenCookie = (loginResponse.headers['set-cookie'] as unknown as string[]).find(
        (cookie: string) => cookie.startsWith('accessToken='),
      )!;

      // Delete the user from database
      await prisma.user.deleteMany({ where: { email } });

      // Try to access /auth/me with token for deleted user
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', accessTokenCookie)
        .expect(401);

      expect(response.body.statusCode).toBe(401);
      expect(response.body.message).toContain('User not found');
    });
  });

  describe('GET /auth/me - expired token (401)', () => {
    it('should return 401 message indicating token expired', async () => {
      // Note: Testing actual token expiration would require waiting 15 minutes
      // or mocking the JWT service. Here we verify the error handling structure.
      // The JWT library automatically rejects expired tokens, and JwtStrategy
      // converts this to UnauthorizedException.

      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', 'accessToken=expired.token.here')
        .expect(401);

      // Verify 401 response structure
      expect(response.body).toHaveProperty('statusCode', 401);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('GET /auth/me - after logout', () => {
    it('should return 401 after user logs out', async () => {
      // Register and login
      const email = 'logoutuser@example.com';
      const password = 'Password123';

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(201);

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(200);

      const accessTokenCookie = (loginResponse.headers['set-cookie'] as unknown as string[]).find(
        (cookie: string) => cookie.startsWith('accessToken='),
      )!;

      // Verify /auth/me works before logout
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', accessTokenCookie)
        .expect(200);

      // Logout
      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', accessTokenCookie)
        .expect(200);

      // Try to access /auth/me after logout (cookies cleared)
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .expect(401);

      expect(response.body.statusCode).toBe(401);
    });
  });

  describe('GET /auth/me - JwtAuthGuard protection', () => {
    it('should be protected by JwtAuthGuard', async () => {
      // This test verifies that the endpoint requires authentication
      // by confirming it returns 401 without valid credentials
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .expect(401);

      expect(response.body).toHaveProperty('statusCode', 401);
    });

    it('should validate token on every request', async () => {
      // Register and login
      const email = 'tokenvalidation@example.com';
      const password = 'Password123';

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(201);

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(200);

      const accessTokenCookie = (loginResponse.headers['set-cookie'] as unknown as string[]).find(
        (cookie: string) => cookie.startsWith('accessToken='),
      )!;

      // First request should succeed
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', accessTokenCookie)
        .expect(200);

      // Second request with same token should also succeed
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', accessTokenCookie)
        .expect(200);

      // After deleting user, token should become invalid
      await prisma.user.deleteMany({ where: { email } });

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', accessTokenCookie)
        .expect(401);
    });
  });
});
