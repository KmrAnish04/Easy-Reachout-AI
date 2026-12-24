import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

function expectClearedCookies(setCookie: string | string[]): void {
  const cookies = ([] as string[]).concat(setCookie);
  for (const name of ['accessToken', 'refreshToken']) {
    expect(cookies).toContainEqual(
      expect.stringMatching(new RegExp(`^${name}=;.*Expires=Thu, 01 Jan 1970`)),
    );
  }
}

describe('Auth Registration and Login (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());

    // Apply same validation pipe as main app
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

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

  describe('POST /auth/register', () => {
    describe('Successful registration', () => {
      it('should create user and return 201 with user id and email', async () => {
        const userData = {
          email: 'newuser@example.com',
          password: 'ValidPass123',
        };

        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send(userData)
          .expect(201);

        // Verify response structure
        expect(response.body).toHaveProperty('id');
        expect(response.body).toHaveProperty('email');
        expect(response.body.email).toBe(userData.email);

        // Verify password is not returned
        expect(response.body).not.toHaveProperty('password');
        expect(response.body).not.toHaveProperty('passwordHash');

        // Verify user was created in database
        const user = await prisma.user.findUnique({
          where: { email: userData.email },
        });
        expect(user).toBeTruthy();
        expect(user?.email).toBe(userData.email);
        expect(user?.passwordHash).toBeDefined();
        expect(user?.passwordHash).not.toBe(userData.password); // Password should be hashed
      });

      it('should hash password before storing', async () => {
        const userData = {
          email: 'hashtest@example.com',
          password: 'MySecurePassword123',
        };

        await request(app.getHttpServer())
          .post('/auth/register')
          .send(userData)
          .expect(201);

        const user = await prisma.user.findUnique({
          where: { email: userData.email },
        });

        // Password should be hashed (argon2 hashes start with $argon2)
        expect(user?.passwordHash).toBeDefined();
        expect(user?.passwordHash).not.toBe(userData.password);
        expect(user?.passwordHash).toMatch(/^\$argon2/);
      });
    });

    describe('Invalid email format (400)', () => {
      it('should return 400 for missing @ symbol', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'invalidemail.com',
            password: 'ValidPass123',
          })
          .expect(400);

        expect(response.body.message.join(' ').toLowerCase()).toContain(
          'email',
        );
      });

      it('should return 400 for missing domain', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'user@',
            password: 'ValidPass123',
          })
          .expect(400);

        expect(response.body.message.join(' ').toLowerCase()).toContain(
          'email',
        );
      });

      it('should return 400 for empty email', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: '',
            password: 'ValidPass123',
          })
          .expect(400);

        expect(response.body.message.join(' ').toLowerCase()).toContain(
          'email',
        );
      });

      it('should return 400 for missing email field', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            password: 'ValidPass123',
          })
          .expect(400);

        expect(response.body.message.join(' ').toLowerCase()).toContain(
          'email',
        );
      });
    });

    describe('Invalid password (400)', () => {
      it('should return 400 for password less than 8 characters', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'user@example.com',
            password: 'Short1',
          })
          .expect(400);

        expect(response.body.message.join(' ').toLowerCase()).toContain(
          'password',
        );
        expect(
          response.body.message.some((msg: string) =>
            msg.toLowerCase().includes('8'),
          ),
        ).toBe(true);
      });

      it('should return 400 for empty password', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'user@example.com',
            password: '',
          })
          .expect(400);

        expect(response.body.message.join(' ').toLowerCase()).toContain(
          'password',
        );
      });

      it('should return 400 for missing password field', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'user@example.com',
          })
          .expect(400);

        expect(response.body.message.join(' ').toLowerCase()).toContain(
          'password',
        );
      });
    });

    describe('Duplicate email (409)', () => {
      it('should return 409 when email already exists', async () => {
        const userData = {
          email: 'duplicate@example.com',
          password: 'ValidPass123',
        };

        // First registration should succeed
        await request(app.getHttpServer())
          .post('/auth/register')
          .send(userData)
          .expect(201);

        // Second registration with same email should fail
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send(userData)
          .expect(409);

        expect(response.body.message).toContain('Email already registered');
      });

      it('should return 409 for case-insensitive duplicate email', async () => {
        const userData = {
          email: 'User@Example.COM',
          password: 'ValidPass123',
        };

        // Register with mixed case
        await request(app.getHttpServer())
          .post('/auth/register')
          .send(userData)
          .expect(201);

        // Try to register with different case
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'user@example.com',
            password: 'DifferentPass456',
          })
          .expect(409);

        expect(response.body.message).toContain('Email already registered');
      });
    });
  });

  describe('POST /auth/login', () => {
    const testUser = {
      email: 'logintest@example.com',
      password: 'ValidPass123',
    };

    beforeEach(async () => {
      // Create a test user before each login test
      await request(app.getHttpServer())
        .post('/auth/register')
        .send(testUser)
        .expect(201);
    });

    describe('Successful login', () => {
      it('should return 200 with user data and set cookies', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send(testUser)
          .expect(200);

        // Verify response contains user data
        expect(response.body).toHaveProperty('id');
        expect(response.body).toHaveProperty('email');
        expect(response.body.email).toBe(testUser.email);

        // Verify no sensitive data is returned
        expect(response.body).not.toHaveProperty('password');
        expect(response.body).not.toHaveProperty('passwordHash');

        // Verify cookies are set
        const cookies = response.headers['set-cookie'];
        expect(cookies).toBeDefined();
        expect(Array.isArray(cookies)).toBe(true);

        const accessTokenCookie = cookies.find((cookie: string) =>
          cookie.startsWith('accessToken='),
        );
        const refreshTokenCookie = cookies.find((cookie: string) =>
          cookie.startsWith('refreshToken='),
        );

        expect(accessTokenCookie).toBeDefined();
        expect(refreshTokenCookie).toBeDefined();
      });

      it('should set HttpOnly cookies with security flags', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send(testUser)
          .expect(200);

        const cookies = response.headers['set-cookie'];
        const accessTokenCookie = cookies.find((cookie: string) =>
          cookie.startsWith('accessToken='),
        );
        const refreshTokenCookie = cookies.find((cookie: string) =>
          cookie.startsWith('refreshToken='),
        );

        // Verify HttpOnly flag
        expect(accessTokenCookie).toContain('HttpOnly');
        expect(refreshTokenCookie).toContain('HttpOnly');

        // Verify Secure flag
        expect(accessTokenCookie).toContain('Secure');
        expect(refreshTokenCookie).toContain('Secure');

        // Verify SameSite=Strict flag
        expect(accessTokenCookie).toContain('SameSite=Strict');
        expect(refreshTokenCookie).toContain('SameSite=Strict');

        // Verify Path is set to /
        expect(accessTokenCookie).toContain('Path=/');
        expect(refreshTokenCookie).toContain('Path=/');
      });

      it('should set access token with 15-minute expiration', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send(testUser)
          .expect(200);

        const cookies = response.headers['set-cookie'];
        const accessTokenCookie = cookies.find((cookie: string) =>
          cookie.startsWith('accessToken='),
        );

        // 15 minutes = 900 seconds
        expect(accessTokenCookie).toContain('Max-Age=900');
      });

      it('should set refresh token with 7-day expiration', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send(testUser)
          .expect(200);

        const cookies = response.headers['set-cookie'];
        const refreshTokenCookie = cookies.find((cookie: string) =>
          cookie.startsWith('refreshToken='),
        );

        // 7 days = 604800 seconds
        expect(refreshTokenCookie).toContain('Max-Age=604800');
      });

      it('should allow login with case-insensitive email', async () => {
        // Login with different case than registration
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: testUser.email.toUpperCase(),
            password: testUser.password,
          })
          .expect(200);

        expect(response.body.email).toBe(testUser.email);
      });

      it('should allow access to protected routes after login', async () => {
        // Login
        const loginResponse = await request(app.getHttpServer())
          .post('/auth/login')
          .send(testUser)
          .expect(200);

        const cookies = loginResponse.headers['set-cookie'];

        // Access protected route
        const meResponse = await request(app.getHttpServer())
          .get('/auth/me')
          .set('Cookie', cookies)
          .expect(200);

        expect(meResponse.body.email).toBe(testUser.email);
      });
    });

    describe('Invalid credentials (401)', () => {
      it('should return 401 for non-existent email', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: 'nonexistent@example.com',
            password: 'AnyPassword123',
          })
          .expect(401);

        expect(response.body.message).toBe('Invalid email or password');
      });

      it('should return 401 for incorrect password', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: testUser.email,
            password: 'WrongPassword123',
          })
          .expect(401);

        expect(response.body.message).toBe('Invalid email or password');
      });

      it('should not reveal if email exists in error message', async () => {
        // Test with non-existent email
        const response1 = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: 'nonexistent@example.com',
            password: 'Password123',
          })
          .expect(401);

        // Test with existing email but wrong password
        const response2 = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: testUser.email,
            password: 'WrongPassword123',
          })
          .expect(401);

        // Both should return the same error message
        expect(response1.body.message).toBe(response2.body.message);
        expect(response1.body.message).toBe('Invalid email or password');
      });

      it('should return 401 for empty password', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: testUser.email,
            password: '',
          })
          .expect(401);

        expect(response.body.message).toBe('Invalid email or password');
      });

      it('should not set cookies on failed login', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: testUser.email,
            password: 'WrongPassword',
          })
          .expect(401);

        const cookies = response.headers['set-cookie'];
        expect(cookies).toBeUndefined();
      });
    });

    describe('Invalid request format (400)', () => {
      it('should return 400 for missing email', async () => {
        await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            password: 'Password123',
          })
          .expect(400);
      });

      it('should return 400 for missing password', async () => {
        await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: testUser.email,
          })
          .expect(400);
      });

      it('should return 400 for invalid email format', async () => {
        await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: 'not-an-email',
            password: 'Password123',
          })
          .expect(400);
      });
    });
  });

  describe('Complete authentication flow', () => {
    it('should support registration → login → protected route → logout flow', async () => {
      const userData = {
        email: 'flowtest@example.com',
        password: 'FlowTest123',
      };

      // Step 1: Register
      const registerResponse = await request(app.getHttpServer())
        .post('/auth/register')
        .send(userData)
        .expect(201);

      expect(registerResponse.body).toHaveProperty('id');
      expect(registerResponse.body.email).toBe(userData.email);

      // Step 2: Login
      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send(userData)
        .expect(200);

      expect(loginResponse.body).toHaveProperty('id');
      expect(loginResponse.body.email).toBe(userData.email);

      const cookies = loginResponse.headers['set-cookie'];
      expect(cookies).toBeDefined();

      // Step 3: Access protected route
      const meResponse = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', cookies)
        .expect(200);

      expect(meResponse.body.email).toBe(userData.email);

      // Step 4: Logout
      const logoutResponse = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', cookies)
        .expect(200);

      // Step 5: Logout tells the browser to drop both cookies. Tokens aren't
      // revoked on the server, so a copied one works until it expires.
      expectClearedCookies(logoutResponse.headers['set-cookie']);
      await request(app.getHttpServer()).get('/auth/me').expect(401);
    });

    it('should support token refresh during active session', async () => {
      const userData = {
        email: 'refreshflow@example.com',
        password: 'RefreshTest123',
      };

      // Register and login
      await request(app.getHttpServer())
        .post('/auth/register')
        .send(userData)
        .expect(201);

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send(userData)
        .expect(200);

      const loginCookies = loginResponse.headers['set-cookie'];
      const refreshTokenCookie = loginCookies.find((cookie: string) =>
        cookie.startsWith('refreshToken='),
      );

      // Access protected route with original token
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', loginCookies)
        .expect(200);

      // Refresh token
      const refreshResponse = await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', [refreshTokenCookie])
        .expect(200);

      const newCookies = refreshResponse.headers['set-cookie'];
      expect(newCookies).toBeDefined();

      // Access protected route with new token
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', newCookies)
        .expect(200);
    });

    it('should redirect to login after refresh token expires', async () => {
      // Test with invalid refresh token to simulate expiration
      const invalidRefreshCookie =
        'refreshToken=invalid-token; Path=/; HttpOnly';

      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', [invalidRefreshCookie])
        .expect(401);

      expect(response.body.message).toBe('Invalid refresh token');
    });

    it('should handle multiple concurrent sessions for same user', async () => {
      const userData = {
        email: 'multisession@example.com',
        password: 'MultiSession123',
      };

      // Register
      await request(app.getHttpServer())
        .post('/auth/register')
        .send(userData)
        .expect(201);

      // Login from "device 1"
      const login1Response = await request(app.getHttpServer())
        .post('/auth/login')
        .send(userData)
        .expect(200);

      const cookies1 = login1Response.headers['set-cookie'];

      // Login from "device 2"
      const login2Response = await request(app.getHttpServer())
        .post('/auth/login')
        .send(userData)
        .expect(200);

      const cookies2 = login2Response.headers['set-cookie'];

      // Both sessions should work independently
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', cookies1)
        .expect(200);

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', cookies2)
        .expect(200);

      // Logout from device 1
      const logoutResponse = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', cookies1)
        .expect(200);

      // Device 1 is told to drop its cookies
      expectClearedCookies(logoutResponse.headers['set-cookie']);

      // Device 2 session should still work
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', cookies2)
        .expect(200);
    });
  });
});
