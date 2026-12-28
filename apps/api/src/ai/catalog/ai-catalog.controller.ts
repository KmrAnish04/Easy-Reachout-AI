import { Controller, Get, UseGuards } from '@nestjs/common';
import { AiCatalogProvider } from '@easy-reachout-ai/shared';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { AiCatalogService } from './ai-catalog.service';

@Controller('ai/catalog')
@UseGuards(JwtAuthGuard)
export class AiCatalogController {
  constructor(private readonly catalog: AiCatalogService) {}

  @Get()
  get(): AiCatalogProvider[] {
    return this.catalog.getByokCatalog();
  }
}
