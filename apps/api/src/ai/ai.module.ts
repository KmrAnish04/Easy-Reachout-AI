import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AiCatalogService } from './catalog/ai-catalog.service';

@Module({
  imports: [PrismaModule],
  providers: [AiCatalogService],
  exports: [AiCatalogService],
})
export class AiModule {}
