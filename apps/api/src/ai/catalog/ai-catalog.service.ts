import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { AiProvider } from '@prisma/client';
import { AiCatalogProvider } from '@easy-reachout-ai/shared';
import {
  AiCatalogRepository,
  CatalogModelEntry,
} from './ai-catalog.repository';

export const REFRESH_MS = 5 * 60 * 1000;

/**
 * In-memory copy of the provider and model tables. It is reloaded every few
 * minutes, so a sync or a price's start date needs no restart.
 */
@Injectable()
export class AiCatalogService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AiCatalogService.name);
  private providers = new Map<string, AiProvider>();
  private models = new Map<string, CatalogModelEntry>();
  private timer?: NodeJS.Timeout;

  constructor(private readonly catalog: AiCatalogRepository) {}

  async onModuleInit() {
    await this.refresh();
    this.timer = setInterval(() => {
      this.refresh().catch((error) =>
        this.logger.error('Refresh failed, keeping the old catalog', error),
      );
    }, REFRESH_MS);
    this.timer.unref(); // must not keep the process running by itself
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async refresh(): Promise<void> {
    const [providers, models] = await Promise.all([
      this.catalog.findProviders(),
      this.catalog.findModels(),
    ]);

    // Swap both at once so readers never see a half-loaded catalog.
    this.providers = new Map(providers.map((p) => [p.id, p]));
    this.models = new Map(models.map((m) => [m.id, m]));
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

  /** What users can choose from for their own keys, custom endpoints last. */
  getByokCatalog(): AiCatalogProvider[] {
    return this.getProviders()
      .filter((provider) => provider.byokEnabled)
      .map((provider) => ({
        id: provider.id,
        name: provider.name,
        isCustom: provider.defaultBaseUrl === null,
        models: this.getModels(provider.id)
          .map((model) => ({
            id: model.id,
            displayName: model.displayName,
            tier: model.tier,
            status: model.status,
            supportsVision: model.supportsVision,
            supportsTools: model.supportsTools,
            supportsStructuredOutput: model.supportsStructuredOutput,
            contextWindow: model.contextWindow,
          }))
          .sort((a, b) => a.displayName.localeCompare(b.displayName)),
      }))
      .sort(
        (a, b) =>
          Number(a.isCustom) - Number(b.isCustom) ||
          a.name.localeCompare(b.name),
      );
  }
}
