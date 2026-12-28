import { Injectable } from '@nestjs/common';
import { AiCredential, AiModelTier, AiPayer, AiProvider } from '@prisma/client';
import { AiModelChoice } from '@easy-reachout-ai/shared';
import { CatalogModelEntry } from '../catalog/ai-catalog.repository';
import { AiCatalogService } from '../catalog/ai-catalog.service';
import { AiCredentialsRepository } from '../credentials/ai-credentials.repository';
import { AiLimitsService } from '../limits/ai-limits.service';
import { AiSettingsRepository } from '../settings/ai-settings.repository';

/** What a call needs from its model. */
export type AiCapability = 'vision' | 'tools' | 'structuredOutput';

export interface ResolveOptions {
  tier: AiModelTier;
  needs?: AiCapability[];
}

export interface ResolvedModel {
  /** The name sent to the provider. */
  name: string;
  /** Null for a custom endpoint's model: its price and limits are unknown. */
  entry: CatalogModelEntry | null;
}

export interface ResolvedAi {
  credential: AiCredential;
  provider: AiProvider;
  model: ResolvedModel;
  payer: AiPayer;
}

/** Messages are safe to show to the user. */
const MESSAGES = {
  NO_KEY: 'Add an API key in your AI settings',
  KEY_INVALID: 'Your API key no longer works. Check it in your AI settings',
  NO_MODEL_FOR_TIER: 'No AI model is selected for this kind of task',
  MODEL_RETIRED: 'The selected AI model is no longer available. Pick another',
  CAPABILITY_MISSING: "The selected AI model can't do this task",
  PLATFORM_DISABLED: "The app's AI is not available right now",
};

export type AiResolveErrorCode = keyof typeof MESSAGES;

export class AiResolveError extends Error {
  constructor(readonly code: AiResolveErrorCode) {
    super(MESSAGES[code]);
  }
}

/** Decides which key and model a user's AI call runs on, and who pays. */
@Injectable()
export class AiResolver {
  constructor(
    private readonly settings: AiSettingsRepository,
    private readonly credentials: AiCredentialsRepository,
    private readonly catalog: AiCatalogService,
    private readonly limits: AiLimitsService,
  ) {}

  /** Throws an `AiResolveError` if there is nothing to run the call on. */
  async resolve(
    userId: string,
    { tier, needs = [] }: ResolveOptions,
  ): Promise<ResolvedAi> {
    const { mode, allowPlatformFallback, models } =
      await this.settings.findForUser(userId);
    if (mode === 'PLATFORM') return this.resolvePlatform(tier, needs);

    try {
      return await this.resolveOwn(userId, models[tier], needs);
    } catch (error) {
      if (!allowPlatformFallback || !isKeyProblem(error)) throw error;
      try {
        return await this.resolvePlatform(tier, needs);
      } catch (platformError) {
        // The user can fix their own key, but not the app's.
        throw platformError instanceof AiResolveError ? error : platformError;
      }
    }
  }

  private async resolvePlatform(
    tier: AiModelTier,
    needs: AiCapability[],
  ): Promise<ResolvedAi> {
    if (!(await this.limits.isPlatformAvailable())) {
      throw new AiResolveError('PLATFORM_DISABLED');
    }
    const credential = await this.credentials.findActiveForPlatform();
    const provider =
      credential?.status === 'ACTIVE'
        ? this.catalog.getProvider(credential.providerId)
        : undefined;
    if (!credential || !provider?.platformEnabled) {
      throw new AiResolveError('PLATFORM_DISABLED');
    }

    const entry = this.catalog
      .getModels(provider.id)
      .find((m) => m.onPlatform && m.tier === tier && m.status !== 'RETIRED');
    if (!entry) throw new AiResolveError('NO_MODEL_FOR_TIER');
    requireCapabilities(entry, needs);

    const model = { name: entry.apiModelId, entry };
    return { credential, provider, model, payer: 'PLATFORM' };
  }

  private async resolveOwn(
    userId: string,
    choice: AiModelChoice | null,
    needs: AiCapability[],
  ): Promise<ResolvedAi> {
    if (!choice) {
      const keys = await this.credentials.findAllForUser(userId);
      throw new AiResolveError(keys.length ? 'NO_MODEL_FOR_TIER' : 'NO_KEY');
    }

    const credential = await this.credentials.findForUser(
      userId,
      choice.credentialId,
    );
    if (!credential || credential.status === 'REVOKED') {
      throw new AiResolveError('NO_KEY');
    }
    const provider = this.catalog.getProvider(credential.providerId);
    if (credential.status !== 'ACTIVE' || !provider?.byokEnabled) {
      throw new AiResolveError('KEY_INVALID');
    }

    const model = this.findChosenModel(choice);
    // A custom endpoint's model is allowed to try: nobody knows what it can do.
    if (model.entry) requireCapabilities(model.entry, needs);

    return { credential, provider, model, payer: 'USER' };
  }

  private findChosenModel(choice: AiModelChoice): ResolvedModel {
    if (choice.customModelName !== null) {
      return { name: choice.customModelName, entry: null };
    }
    const chosen = choice.modelId && this.catalog.getModel(choice.modelId);
    if (!chosen) throw new AiResolveError('NO_MODEL_FOR_TIER');

    const entry = this.replaceIfRetired(chosen);
    return { name: entry.apiModelId, entry };
  }

  /** A replacement can be retired too, so this follows the whole chain. */
  private replaceIfRetired(model: CatalogModelEntry): CatalogModelEntry {
    const seen = new Set<string>(); // in case replacements form a loop
    let current: CatalogModelEntry | undefined = model;
    while (current?.status === 'RETIRED' && !seen.has(current.id)) {
      seen.add(current.id);
      current = current.replacedById
        ? this.catalog.getModel(current.replacedById)
        : undefined;
    }
    if (!current || current.status === 'RETIRED') {
      throw new AiResolveError('MODEL_RETIRED');
    }
    return current;
  }
}

/** The fallback is for failing keys, not for model choices. */
function isKeyProblem(error: unknown): boolean {
  return (
    error instanceof AiResolveError &&
    (error.code === 'NO_KEY' || error.code === 'KEY_INVALID')
  );
}

function requireCapabilities(
  model: CatalogModelEntry,
  needs: AiCapability[],
): void {
  const supported: Record<AiCapability, boolean> = {
    vision: model.supportsVision,
    tools: model.supportsTools,
    structuredOutput: model.supportsStructuredOutput,
  };
  if (!needs.every((need) => supported[need])) {
    throw new AiResolveError('CAPABILITY_MISSING');
  }
}
