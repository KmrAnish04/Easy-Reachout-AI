import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AiCredential, AiProvider } from '@prisma/client';
import {
  AiCredentialResponse,
  CreateAiCredentialInput,
} from '@easy-reachout-ai/shared';
import { AiCatalogService } from '../catalog/ai-catalog.service';
import { KeyVaultService } from '../crypto/key-vault.service';
import { AiCredentialsRepository } from './ai-credentials.repository';
import { KeyCheckService } from './key-check.service';
import { KeyCheckResult } from './key-verifier.service';

/** Users' own provider keys. */
@Injectable()
export class AiCredentialsService {
  constructor(
    private readonly credentials: AiCredentialsRepository,
    private readonly catalog: AiCatalogService,
    private readonly vault: KeyVaultService,
    private readonly keyChecks: KeyCheckService,
  ) {}

  async list(userId: string): Promise<AiCredentialResponse[]> {
    const credentials = await this.credentials.findAllForUser(userId);
    return credentials.map(toResponse);
  }

  /** Saves the key only if the provider accepts it. */
  async create(
    userId: string,
    { providerId, apiKey, label, baseUrl }: CreateAiCredentialInput,
  ): Promise<AiCredentialResponse> {
    const provider = this.catalog.getProvider(providerId);
    if (!provider?.byokEnabled) {
      throw new BadRequestException('This provider is not supported');
    }
    const isCustom = provider.defaultBaseUrl === null;
    if (isCustom && !baseUrl) {
      throw new BadRequestException('A base URL is required for this provider');
    }
    // Otherwise a key could be sent somewhere other than its provider.
    if (!isCustom && baseUrl) {
      throw new BadRequestException('This provider does not take a base URL');
    }
    const savedBaseUrl = baseUrl?.replace(/\/+$/, '') ?? null;

    const { result, requestId } = await this.check(
      userId,
      provider,
      null,
      savedBaseUrl,
      apiKey,
    );
    this.throwIfFailed(result);

    const credential = await this.credentials.createForUser(
      userId,
      {
        providerId,
        label,
        baseUrl: savedBaseUrl,
        ...this.vault.encrypt(apiKey),
        last4: apiKey.slice(-4),
      },
      requestId,
    );
    return toResponse(credential);
  }

  /**
   * Re-checks a saved key. A rejected key is marked INVALID; if the provider
   * can't be asked, the status stays as it was and this throws.
   */
  async verify(userId: string, id: string): Promise<AiCredentialResponse> {
    const credential = await this.findOwn(userId, id);
    const { encryptedKey, iv, authTag, keyVersion } = credential;
    if (credential.status === 'REVOKED' || !encryptedKey || !iv || !authTag) {
      throw new NotFoundException('Key not found');
    }
    const provider = this.catalog.getProvider(credential.providerId);
    if (!provider) {
      throw new BadRequestException('This provider is not supported');
    }

    const { result } = await this.check(
      userId,
      provider,
      id,
      credential.baseUrl,
      this.vault.decrypt({ encryptedKey, iv, authTag, keyVersion }),
    );
    if (result.outcome === 'invalid_key') {
      await this.credentials.markInvalid(id, result.message);
    } else {
      this.throwIfFailed(result);
      await this.credentials.markVerified(id);
    }

    return toResponse(await this.findOwn(userId, id));
  }

  /** Keeps the row for history, but destroys the stored key. */
  async remove(userId: string, id: string): Promise<void> {
    await this.findOwn(userId, id);
    await this.credentials.revoke(id);
  }

  private async findOwn(userId: string, id: string): Promise<AiCredential> {
    const credential = await this.credentials.findForUser(userId, id);
    // The same answer for another user's key as for a missing one.
    if (!credential) throw new NotFoundException('Key not found');
    return credential;
  }

  private async check(
    userId: string,
    provider: AiProvider,
    credentialId: string | null,
    baseUrl: string | null,
    apiKey: string,
  ): Promise<{ result: KeyCheckResult; requestId: string }> {
    const url = baseUrl ?? provider.defaultBaseUrl;
    if (!url) throw new BadRequestException('This key has no base URL');

    return this.keyChecks.check({
      payer: 'USER',
      userId,
      credentialId,
      provider,
      baseUrl: url,
      apiKey,
    });
  }

  private throwIfFailed(result: KeyCheckResult): void {
    if (result.outcome === 'ok') return;
    if (result.outcome === 'unavailable') {
      throw new BadGatewayException(result.message);
    }
    throw new BadRequestException(result.message);
  }
}

function toResponse(credential: AiCredential): AiCredentialResponse {
  return {
    id: credential.id,
    providerId: credential.providerId,
    label: credential.label,
    baseUrl: credential.baseUrl,
    last4: credential.last4,
    status: credential.status,
    lastVerifiedAt: credential.lastVerifiedAt?.toISOString() ?? null,
    lastError: credential.lastError,
    createdAt: credential.createdAt.toISOString(),
  };
}
