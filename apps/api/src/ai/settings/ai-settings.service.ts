import { BadRequestException, Injectable } from '@nestjs/common';
import { AiModelChoice, AiSettings } from '@easy-reachout-ai/shared';
import { AiCatalogService } from '../catalog/ai-catalog.service';
import { AiCredentialsRepository } from '../credentials/ai-credentials.repository';
import { AiSettingsRepository } from './ai-settings.repository';

/** How a user wants their AI calls made. */
@Injectable()
export class AiSettingsService {
  constructor(
    private readonly settings: AiSettingsRepository,
    private readonly credentials: AiCredentialsRepository,
    private readonly catalog: AiCatalogService,
  ) {}

  get(userId: string): Promise<AiSettings> {
    return this.settings.findForUser(userId);
  }

  /**
   * Choices that didn't change aren't checked again. Otherwise a key that
   * stopped working would keep its owner from switching modes.
   */
  async update(userId: string, next: AiSettings): Promise<AiSettings> {
    const saved = await this.settings.findForUser(userId);
    for (const tier of ['FAST', 'SMART'] as const) {
      const choice = next.models[tier];
      if (choice && !isSameChoice(choice, saved.models[tier])) {
        await this.checkChoice(userId, choice);
      }
    }

    await this.settings.saveForUser(userId, next);
    return this.settings.findForUser(userId);
  }

  private async checkChoice(
    userId: string,
    { credentialId, modelId }: AiModelChoice,
  ): Promise<void> {
    const credential = await this.credentials.findForUser(userId, credentialId);
    // The same answer for another user's key as for a missing one.
    if (!credential || credential.status === 'REVOKED') {
      throw new BadRequestException('Key not found');
    }
    if (credential.status !== 'ACTIVE') {
      throw new BadRequestException('This key does not work. Verify it first');
    }

    const provider = this.catalog.getProvider(credential.providerId);
    if (!provider?.byokEnabled) {
      throw new BadRequestException('This provider is not supported');
    }
    if (modelId === null) {
      // Only custom endpoints take a typed model name.
      if (provider.defaultBaseUrl !== null) {
        throw new BadRequestException('Pick a model from the list');
      }
      return;
    }

    const model = this.catalog.getModel(modelId);
    if (model?.providerId !== credential.providerId) {
      throw new BadRequestException("This model doesn't belong to the key");
    }
    if (model.status === 'RETIRED') {
      throw new BadRequestException('This model is no longer available');
    }
  }
}

function isSameChoice(a: AiModelChoice, b: AiModelChoice | null): boolean {
  return (
    a.credentialId === b?.credentialId &&
    a.modelId === b.modelId &&
    a.customModelName === b.customModelName
  );
}
