import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProviderFetch } from './adapters/provider-fetch';
import { AiCatalogController } from './catalog/ai-catalog.controller';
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
import { AiDebugController } from './debug/ai-debug.controller';
import { AiGateway } from './gateway/ai-gateway';
import { AiLimitsService } from './limits/ai-limits.service';
import { AiUsageController } from './limits/ai-usage.controller';
import { AiUsageRepository } from './limits/ai-usage.repository';
import { AiRequestsReaper } from './requests/ai-requests.reaper';
import { AiRequestsRepository } from './requests/ai-requests.repository';
import { AiResolver } from './resolver/ai-resolver';
import { AiSettingsController } from './settings/ai-settings.controller';
import { AiSettingsRepository } from './settings/ai-settings.repository';
import { AiSettingsService } from './settings/ai-settings.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [
    AiCatalogController,
    AiCredentialsController,
    AiSettingsController,
    AiUsageController,
    AiDebugController,
  ],
  providers: [
    AiCatalogRepository,
    AiCredentialsRepository,
    AiRequestsRepository,
    AiSettingsRepository,
    AiUsageRepository,
    AiCatalogService,
    KeyVaultService,
    HostResolver,
    ProviderHttp,
    KeyVerifierService,
    KeyCheckService,
    AiCredentialsService,
    AiSettingsService,
    AiLimitsService,
    AiResolver,
    ProviderFetch,
    AiGateway,
    AiRequestsReaper,
  ],
  exports: [AiCatalogService, KeyVaultService, AiGateway],
})
export class AiModule {}
