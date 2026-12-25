import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { aiCatalogSchema } from '@easy-reachout-ai/shared';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { withoutAuthLimits } from './auth-limits';
import { findCookie } from './cookies';

describe('/ai/catalog (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await withoutAuthLimits(
      Test.createTestingModule({ imports: [AppModule] }),
    ).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    await app.get(PrismaService).user.deleteMany({});
  });

  afterAll(async () => {
    await app.close();
  });

  it('requires a signed-in user', async () => {
    await request(app.getHttpServer()).get('/ai/catalog').expect(401);
  });

  it('lists the providers and models users can choose from', async () => {
    const credentials = {
      email: 'catalog@example.com',
      password: 'Password123',
    };
    const http = () => request(app.getHttpServer());
    await http().post('/auth/register').send(credentials).expect(201);
    const login = await http().post('/auth/login').send(credentials);

    const response = await http()
      .get('/ai/catalog')
      .set('Cookie', findCookie(login, 'accessToken'))
      .expect(200);
    const providers = aiCatalogSchema.parse(response.body);
    const find = (id: string) => providers.find((p) => p.id === id);

    expect(find('openai')?.isCustom).toBe(false);
    expect(find('openai')?.models.length).toBeGreaterThan(0);
    expect(find('custom')).toMatchObject({ isCustom: true, models: [] });
  });
});
