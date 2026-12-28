import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AccessTokenGuard } from './access-token.guard';
import { AccessTokensController } from './access-tokens.controller';
import { AccessTokensRepository } from './access-tokens.repository';
import { AccessTokensService } from './access-tokens.service';
import { RejectedCalls } from './rejected-calls';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AccessTokensController],
  providers: [
    AccessTokensRepository,
    AccessTokensService,
    AccessTokenGuard,
    RejectedCalls,
  ],
  exports: [AccessTokensService, AccessTokenGuard, RejectedCalls],
})
export class AccessTokensModule {}
