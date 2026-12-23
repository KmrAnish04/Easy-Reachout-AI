import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AiCatalogService } from './catalog/ai-catalog.service';
import { KeyVaultService } from './crypto/key-vault.service';

@Module({
  imports: [PrismaModule],
  providers: [AiCatalogService, KeyVaultService],
  exports: [AiCatalogService, KeyVaultService],
})
export class AiModule {}
