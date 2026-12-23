import { Injectable, OnModuleInit } from '@nestjs/common';
import { AiModel, AiModelPrice, AiProvider } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export type CatalogModelEntry = AiModel & {
  /** The price in effect when the catalog was loaded. */
  price: AiModelPrice | null;
};

/**
 * In-memory copy of the provider and model tables. Call `refresh()` after a
 * sync to pick up changes without restarting.
 */
@Injectable()
export class AiCatalogService implements OnModuleInit {
  private providers = new Map<string, AiProvider>();
  private models = new Map<string, CatalogModelEntry>();

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.refresh();
  }

  async refresh(): Promise<void> {
    const [providers, models] = await Promise.all([
      this.prisma.aiProvider.findMany(),
      this.prisma.aiModel.findMany({
        include: {
          prices: {
            where: { effectiveFrom: { lte: new Date() } },
            orderBy: { effectiveFrom: 'desc' },
            take: 1,
          },
        },
      }),
    ]);

    // Swap both at once so readers never see a half-loaded catalog.
    this.providers = new Map(providers.map((p) => [p.id, p]));
    this.models = new Map(
      models.map(({ prices, ...model }) => [
        model.id,
        { ...model, price: prices[0] ?? null },
      ]),
    );
  }

  getProviders(): AiProvider[] {
    return [...this.providers.values()];
  }

  getProvider(id: string): AiProvider | undefined {
    return this.providers.get(id);
  }

  getModels(providerId: string): CatalogModelEntry[] {
    return [...this.models.values()].filter((m) => m.providerId === providerId);
  }

  getModel(id: string): CatalogModelEntry | undefined {
    return this.models.get(id);
  }
}
