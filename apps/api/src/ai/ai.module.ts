import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AiCatalogRepository } from './catalog/ai-catalog.repository';
import { AiCatalogService } from './catalog/ai-catalog.service';
import { AiCredentialsController } from './credentials/ai-credentials.controller';
import { AiCredentialsRepository } from './credentials/ai-credentials.repository';
import { AiCredentialsService } from './credentials/ai-credentials.service';
import { HostResolver } from './credentials/host-resolver';
import { KeyCheckService } from './credentials/key-check.service';
import { KeyVerifierService } from './credentials/key-verifier.service';
import { ProviderHttp } from './credentials/provider-http';
import { KeyVaultService } from './crypto/key-vault.service';
import { AiRequestsRepository } from './requests/ai-requests.repository';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AiCredentialsController],
  providers: [
    AiCatalogRepository,
    AiCredentialsRepository,
    AiRequestsRepository,
    AiCatalogService,
    KeyVaultService,
    HostResolver,
    ProviderHttp,
    KeyVerifierService,
    KeyCheckService,
    AiCredentialsService,
  ],
  exports: [AiCatalogService, KeyVaultService],
})
export class AiModule {}
