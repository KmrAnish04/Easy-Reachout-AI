import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { Environment } from './config/env.validation';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get<ConfigService<Environment, true>>(ConfigService);

  // Rate limits count by IP address. Behind a proxy that would be the proxy's
  // own address for everyone, unless it's told how many proxies to look past.
  app.set(
    'trust proxy',
    Number(config.get('TRUST_PROXY_HOPS', { infer: true })),
  );

  // Enable cookie parsing for JWT extraction
  app.use(cookieParser());

  // Enable CORS for frontend with credentials support
  app.enableCors({
    origin: config.get('FRONTEND_URL', { infer: true }),
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Set-Cookie'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  });

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  console.log(`🚀 API Server running on http://localhost:${port}`);
  console.log(`📊 Health check: http://localhost:${port}/health`);
}

void bootstrap();
