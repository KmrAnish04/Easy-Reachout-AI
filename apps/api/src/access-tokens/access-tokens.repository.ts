import { Injectable } from '@nestjs/common';
import { AccessToken, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const withoutHash = {
  id: true,
  name: true,
  last4: true,
  permissions: true,
  createdAt: true,
  expiresAt: true,
  lastUsedAt: true,
} satisfies Prisma.AccessTokenSelect;

export type SavedToken = Prisma.AccessTokenGetPayload<{
  select: typeof withoutHash;
}>;

export type NewToken = Pick<
  AccessToken,
  'name' | 'tokenHash' | 'last4' | 'permissions' | 'expiresAt'
>;

const usableToken = {
  id: true,
  permissions: true,
  user: { select: { id: true, email: true } },
} satisfies Prisma.AccessTokenSelect;

export type UsableToken = Prisma.AccessTokenGetPayload<{
  select: typeof usableToken;
}>;

/** Tokens that let an app act for a user. */
@Injectable()
export class AccessTokensRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Newest first. Includes expired tokens, but not revoked ones. */
  findAllForUser(userId: string): Promise<SavedToken[]> {
    return this.prisma.accessToken.findMany({
      where: { userId, revokedAt: null },
      select: withoutHash,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  create(userId: string, token: NewToken): Promise<SavedToken> {
    return this.prisma.accessToken.create({
      data: { ...token, userId },
      select: withoutHash,
    });
  }

  /**
   * Keeps the row, so past calls still show which token made them. Returns
   * false if the user has no such token or it's already revoked.
   */
  async revoke(userId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.accessToken.updateMany({
      where: { id, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count > 0;
  }

  /** Null if there is no such token, or it's expired or revoked. */
  findUsable(tokenHash: string): Promise<UsableToken | null> {
    return this.prisma.accessToken.findUnique({
      where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
      select: usableToken,
    });
  }

  /** Does nothing if this was already saved after `since`. */
  async markUsed(id: string, since: Date): Promise<void> {
    await this.prisma.accessToken.updateMany({
      where: {
        id,
        OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: since } }],
      },
      data: { lastUsedAt: new Date() },
    });
  }
}
