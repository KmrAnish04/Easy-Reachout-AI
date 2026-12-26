import { Injectable } from '@nestjs/common';
import { AiModel, AiModelPrice, AiProvider } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export type CatalogModelEntry = AiModel & {
  /** The price in effect when the model was loaded. */
  price: AiModelPrice | null;
};

@Injectable()
export class AiCatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  findProviders(): Promise<AiProvider[]> {
    return this.prisma.aiProvider.findMany();
  }

  findProvider(id: string): Promise<AiProvider | null> {
    return this.prisma.aiProvider.findUnique({ where: { id } });
  }

  /** Providers the app's own keys can be for. */
  findPlatformProviders(): Promise<AiProvider[]> {
    return this.prisma.aiProvider.findMany({
      where: { platformEnabled: true },
      orderBy: { id: 'asc' },
    });
  }

  async findModels(): Promise<CatalogModelEntry[]> {
    const models = await this.prisma.aiModel.findMany({
      include: {
        prices: {
          where: { effectiveFrom: { lte: new Date() } },
          orderBy: { effectiveFrom: 'desc' },
          take: 1,
        },
      },
    });
    return models.map(({ prices, ...model }) => ({
      ...model,
      price: prices[0] ?? null,
    }));
  }
}
