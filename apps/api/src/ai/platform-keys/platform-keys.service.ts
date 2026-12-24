import { Injectable } from '@nestjs/common';
import { AiCredential, AiProvider } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  KeyCheckResult,
  KeyVerifierService,
} from '../credentials/key-verifier.service';
import { loggedKeyCheck } from '../credentials/logged-key-check';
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
    private readonly prisma: PrismaService,
    private readonly vault: KeyVaultService,
    private readonly verifier: KeyVerifierService,
  ) {}

  list(): Promise<AiCredential[]> {
    return this.prisma.aiCredential.findMany({
      where: { ownerType: 'PLATFORM' },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** The provider a new key can be added for, or an error saying why not. */
  async getProvider(providerId: string): Promise<AiProvider> {
    const provider = await this.prisma.aiProvider.findUnique({
      where: { id: providerId },
    });
    if (!provider?.platformEnabled || !provider.defaultBaseUrl) {
      const allowed = await this.prisma.aiProvider.findMany({
        where: { platformEnabled: true },
        orderBy: { id: 'asc' },
      });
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

    const credential = await this.prisma.aiCredential.create({
      data: {
        ownerType: 'PLATFORM',
        providerId,
        label: label ?? provider.name,
        ...this.vault.encrypt(apiKey),
        last4: apiKey.slice(-4),
        lastVerifiedAt: new Date(),
      },
    });
    await this.prisma.aiRequest.update({
      where: { id: requestId },
      data: { credentialId: credential.id },
    });

    return activate ? this.switchTo(credential.id) : credential;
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
      await this.prisma.aiCredential.updateMany({
        where: { id, status: { not: 'REVOKED' } },
        data: { status: 'INVALID', lastError: result.message },
      });
    }
    if (result.outcome !== 'ok') {
      throw new PlatformKeyError(
        `${result.message}. The active key was not changed.`,
      );
    }

    return this.switchTo(id);
  }

  /** Destroys a stored key. The active one can't be revoked. */
  async revoke(id: string): Promise<void> {
    await this.find(id);
    const { count } = await this.prisma.aiCredential.updateMany({
      where: { id, isActive: false },
      data: {
        status: 'REVOKED',
        encryptedKey: null,
        iv: null,
        authTag: null,
      },
    });
    if (count === 0) {
      throw new PlatformKeyError(
        'This is the active key. Activate another one first.',
      );
    }
  }

  private async find(id: string): Promise<AiCredential> {
    const credential = await this.prisma.aiCredential.findFirst({
      where: { id, ownerType: 'PLATFORM' },
    });
    if (!credential) throw new PlatformKeyError(`No platform key "${id}"`);
    return credential;
  }

  /** Both changes happen together, so a failure keeps the old key active. */
  private async switchTo(id: string): Promise<AiCredential> {
    const [, credential] = await this.prisma.$transaction([
      this.prisma.aiCredential.updateMany({
        where: { ownerType: 'PLATFORM', isActive: true },
        data: { isActive: false },
      }),
      this.prisma.aiCredential.update({
        where: { id, status: { not: 'REVOKED' } },
        data: {
          isActive: true,
          status: 'ACTIVE',
          lastVerifiedAt: new Date(),
          lastError: null,
        },
      }),
    ]);
    return credential;
  }

  private check(
    provider: AiProvider,
    credentialId: string | null,
    apiKey: string,
  ): Promise<{ result: KeyCheckResult; requestId: string }> {
    return loggedKeyCheck(this.prisma, this.verifier, {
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
