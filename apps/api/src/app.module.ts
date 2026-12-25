import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { PrismaModule } from './prisma/prisma.module';
import { throttling } from './common/throttling';
import { AppConfigModule } from './config/config.module';
import { AuthModule } from './auth/auth.module';
import { AiModule } from './ai/ai.module';

@Module({
  imports: [
    AppConfigModule,
    ThrottlerModule.forRoot(throttling),
    PrismaModule,
    AuthModule,
    AiModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
