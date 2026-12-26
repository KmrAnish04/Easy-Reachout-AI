import { Injectable } from '@nestjs/common';
import { AiCredential, AiProvider } from '@prisma/client';
import { AiCatalogRepository } from '../catalog/ai-catalog.repository';
import { AiCredentialsRepository } from '../credentials/ai-credentials.repository';
import { KeyCheckService } from '../credentials/key-check.service';
import { KeyCheckResult } from '../credentials/key-verifier.service';
import { KeyVaultService } from '../crypto/key-vault.service';

/** A refused request. The message is safe to print. */
export class PlatformKeyError extends Error {}

/**
 * The app's own provider keys. Several can be stored, but at most one is
 * active, and it stays active until another one is activated.
 */
@Injectable()
export class PlatformKeysService {
  constructor(
    private readonly credentials: AiCredentialsRepository,
    private readonly catalog: AiCatalogRepository,
    private readonly vault: KeyVaultService,
    private readonly keyChecks: KeyCheckService,
  ) {}

  list(): Promise<AiCredential[]> {
    return this.credentials.findAllForPlatform();
  }

  /** The provider a new key can be added for, or an error saying why not. */
  async getProvider(providerId: string): Promise<AiProvider> {
    const provider = await this.catalog.findProvider(providerId);
    if (!provider?.platformEnabled || !provider.defaultBaseUrl) {
      const allowed = await this.catalog.findPlatformProviders();
      throw new PlatformKeyError(
        `"${providerId}" can't hold the app's key. Providers that can: ` +
          (allowed.map((p) => p.id).join(', ') || 'none'),
      );
    }
    return provider;
  }

  /** Saves the key only if the provider accepts it. */
  async add(
    providerId: string,
    apiKey: string,
    { label, activate = false }: { label?: string; activate?: boolean } = {},
  ): Promise<AiCredential> {
    const provider = await this.getProvider(providerId);
    const { result, requestId } = await this.check(provider, null, apiKey);
    if (result.outcome !== 'ok') {
      throw new PlatformKeyError(`${result.message}. The key was not saved.`);
    }

    const credential = await this.credentials.createForPlatform(
      {
        providerId,
        label: label ?? provider.name,
        baseUrl: null,
        ...this.vault.encrypt(apiKey),
        last4: apiKey.slice(-4),
      },
      requestId,
    );

    return activate ? this.credentials.activate(credential.id) : credential;
  }

  /** Makes a stored key the active one, if its provider still accepts it. */
  async activate(id: string): Promise<AiCredential> {
    const credential = await this.find(id);
    const { encryptedKey, iv, authTag, keyVersion } = credential;
    if (credential.status === 'REVOKED' || !encryptedKey || !iv || !authTag) {
      throw new PlatformKeyError('This key was revoked. Add it again.');
    }
    const provider = await this.getProvider(credential.providerId);
    const apiKey = this.vault.decrypt({
      encryptedKey,
      iv,
      authTag,
      keyVersion,
    });

    const { result } = await this.check(provider, id, apiKey);
    if (result.outcome === 'invalid_key') {
      await this.credentials.markInvalid(id, result.message);
    }
    if (result.outcome !== 'ok') {
      throw new PlatformKeyError(
        `${result.message}. The active key was not changed.`,
      );
    }

    return this.credentials.activate(id);
  }

  /** Destroys a stored key. The active one can't be revoked. */
  async revoke(id: string): Promise<void> {
    await this.find(id);
    if (!(await this.credentials.revoke(id))) {
      throw new PlatformKeyError(
        'This is the active key. Activate another one first.',
      );
    }
  }

  private async find(id: string): Promise<AiCredential> {
    const credential = await this.credentials.findForPlatform(id);
    if (!credential) throw new PlatformKeyError(`No platform key "${id}"`);
    return credential;
  }

  private check(
    provider: AiProvider,
    credentialId: string | null,
    apiKey: string,
  ): Promise<{ result: KeyCheckResult; requestId: string }> {
    return this.keyChecks.check({
      payer: 'PLATFORM',
      userId: null,
      credentialId,
      provider,
      // Set for every provider `getProvider` returns.
      baseUrl: provider.defaultBaseUrl!,
      apiKey,
    });
  }
}
