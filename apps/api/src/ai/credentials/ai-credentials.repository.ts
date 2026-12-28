import { Injectable } from '@nestjs/common';
import { AiCredential, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { EncryptedKey } from '../crypto/key-vault.service';

/** A key its provider has just accepted, ready to store. */
export interface NewKey extends EncryptedKey {
  providerId: string;
  label: string;
  baseUrl: string | null;
  last4: string;
}

/** Stored provider keys: users' own (USER) and the app's (PLATFORM). */
@Injectable()
export class AiCredentialsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Leaves out removed keys. */
  findAllForUser(userId: string): Promise<AiCredential[]> {
    return this.prisma.aiCredential.findMany({
      where: { userId, ownerType: 'USER', status: { not: 'REVOKED' } },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Null for another user's key too. */
  findForUser(userId: string, id: string): Promise<AiCredential | null> {
    return this.prisma.aiCredential.findFirst({
      where: { id, userId, ownerType: 'USER' },
    });
  }

  /** Includes revoked keys. */
  findAllForPlatform(): Promise<AiCredential[]> {
    return this.prisma.aiCredential.findMany({
      where: { ownerType: 'PLATFORM' },
      orderBy: { createdAt: 'asc' },
    });
  }

  findForPlatform(id: string): Promise<AiCredential | null> {
    return this.prisma.aiCredential.findFirst({
      where: { id, ownerType: 'PLATFORM' },
    });
  }

  /** The key the app's own calls use. It may have become INVALID. */
  findActiveForPlatform(): Promise<AiCredential | null> {
    return this.prisma.aiCredential.findFirst({
      where: { ownerType: 'PLATFORM', isActive: true },
    });
  }

  createForUser(
    userId: string,
    key: NewKey,
    keyCheckId: string,
  ): Promise<AiCredential> {
    return this.create({ ...key, ownerType: 'USER', userId }, keyCheckId);
  }

  createForPlatform(key: NewKey, keyCheckId: string): Promise<AiCredential> {
    return this.create({ ...key, ownerType: 'PLATFORM' }, keyCheckId);
  }

  /** Does nothing to a key revoked in the meantime. */
  async markVerified(id: string): Promise<void> {
    await this.updateUnlessRevoked(id, {
      status: 'ACTIVE',
      lastVerifiedAt: new Date(),
      lastError: null,
    });
  }

  /** Does nothing to a key revoked in the meantime. */
  async markInvalid(id: string, lastError: string): Promise<void> {
    await this.updateUnlessRevoked(id, { status: 'INVALID', lastError });
  }

  /**
   * Keeps the row for history, but destroys the stored key. Returns false,
   * changing nothing, if it's the active platform key.
   */
  async revoke(id: string): Promise<boolean> {
    const { count } = await this.prisma.aiCredential.updateMany({
      where: { id, isActive: false },
      data: {
        status: 'REVOKED',
        encryptedKey: null,
        iv: null,
        authTag: null,
      },
    });
    return count > 0;
  }

  /**
   * Makes a just-verified platform key the active one. Both changes happen
   * together, so a failure keeps the old key active.
   */
  async activate(id: string): Promise<AiCredential> {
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

  /** Saves the key and links the check that accepted it, in one write. */
  private create(
    data: Prisma.AiCredentialUncheckedCreateInput,
    keyCheckId: string,
  ): Promise<AiCredential> {
    return this.prisma.aiCredential.create({
      data: {
        ...data,
        lastVerifiedAt: new Date(),
        requests: { connect: { id: keyCheckId } },
      },
    });
  }

  private async updateUnlessRevoked(
    id: string,
    data: Prisma.AiCredentialUpdateManyMutationInput,
  ): Promise<void> {
    await this.prisma.aiCredential.updateMany({
      where: { id, status: { not: 'REVOKED' } },
      data,
    });
  }
}
