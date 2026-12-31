import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { PrismaModule } from './prisma/prisma.module';
import { throttling } from './common/throttling';
import { AppConfigModule } from './config/config.module';
import { AuthModule } from './auth/auth.module';
import { AiModule } from './ai/ai.module';
import { JobsModule } from './jobs/jobs.module';
import { AccessTokensModule } from './access-tokens/access-tokens.module';
import { McpModule } from './mcp/mcp.module';
import { ProfileModule } from './profile/profile.module';

@Module({
  imports: [
    AppConfigModule,
    ThrottlerModule.forRoot(throttling),
    PrismaModule,
    AuthModule,
    AiModule,
    JobsModule,
    AccessTokensModule,
    McpModule,
    ProfileModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
