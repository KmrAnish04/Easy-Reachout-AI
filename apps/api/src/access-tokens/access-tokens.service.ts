import { Injectable, NotFoundException } from '@nestjs/common';
import {
  AccessTokenResponse,
  CreateAccessTokenInput,
  CreatedAccessTokenResponse,
  Permission,
  permissionSchema,
} from '@easy-reachout-ai/shared';
import { ValidatedUser } from '../auth/jwt.strategy';
import { AccessTokensRepository, SavedToken } from './access-tokens.repository';
import { generateToken, hashToken } from './token-secret';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Saves a write on every call when an app makes many in a row. */
const LAST_USED_PRECISION_MS = 60 * 1000;

/** Who a token acts for, and what it may do. */
export interface TokenAccess {
  user: ValidatedUser;
  tokenId: string;
  permissions: Permission[];
}

@Injectable()
export class AccessTokensService {
  constructor(private readonly tokens: AccessTokensRepository) {}

  async list(userId: string): Promise<AccessTokenResponse[]> {
    return (await this.tokens.findAllForUser(userId)).map(toResponse);
  }

  /** The only time the token itself is returned. */
  async create(
    userId: string,
    { name, permissions, expiresInDays }: CreateAccessTokenInput,
  ): Promise<CreatedAccessTokenResponse> {
    const { token, tokenHash, last4 } = generateToken();
    const saved = await this.tokens.create(userId, {
      name,
      permissions,
      tokenHash,
      last4,
      expiresAt: new Date(Date.now() + expiresInDays * DAY_MS),
    });
    return { ...toResponse(saved), token };
  }

  async revoke(userId: string, id: string): Promise<void> {
    const revoked = await this.tokens.revoke(userId, id);
    // The same answer for another user's token as for a missing one.
    if (!revoked) throw new NotFoundException('Access token not found');
  }

  /** Null if the token is unknown, expired or revoked. */
  async authenticate(token: string): Promise<TokenAccess | null> {
    const found = await this.tokens.findUsable(hashToken(token));
    if (!found) return null;

    await this.tokens.markUsed(
      found.id,
      new Date(Date.now() - LAST_USED_PRECISION_MS),
    );
    return {
      user: found.user,
      tokenId: found.id,
      permissions: knownPermissions(found.permissions),
    };
  }
}

/** Drops names that no longer exist, so an old token can't use them. */
function knownPermissions(names: string[]): Permission[] {
  return names.filter(
    (name): name is Permission => permissionSchema.safeParse(name).success,
  );
}

function toResponse(token: SavedToken): AccessTokenResponse {
  return {
    id: token.id,
    name: token.name,
    last4: token.last4,
    permissions: knownPermissions(token.permissions),
    createdAt: token.createdAt.toISOString(),
    expiresAt: token.expiresAt.toISOString(),
    lastUsedAt: token.lastUsedAt?.toISOString() ?? null,
  };
}
