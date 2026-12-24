import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AiCatalogService } from './catalog/ai-catalog.service';
import { AiCredentialsController } from './credentials/ai-credentials.controller';
import { AiCredentialsService } from './credentials/ai-credentials.service';
import { HostResolver } from './credentials/host-resolver';
import { KeyVerifierService } from './credentials/key-verifier.service';
import { ProviderHttp } from './credentials/provider-http';
import { KeyVaultService } from './crypto/key-vault.service';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    // Counts are kept in memory: per API instance, reset on restart.
    ThrottlerModule.forRoot([{ limit: 10, ttl: 60 * 60 * 1000 }]),
  ],
  controllers: [AiCredentialsController],
  providers: [
    AiCatalogService,
    KeyVaultService,
    HostResolver,
    ProviderHttp,
    KeyVerifierService,
    AiCredentialsService,
  ],
  exports: [AiCatalogService, KeyVaultService],
})
export class AiModule {}
