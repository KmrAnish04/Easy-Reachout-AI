import { createHash, randomBytes } from 'crypto';

/** Makes a leaked token easy to recognise, for people and secret scanners. */
const PREFIX = 'ero_';

export interface TokenSecret {
  /** Shown to the user once. Never store or log it. */
  token: string;
  tokenHash: string;
  last4: string;
}

export function generateToken(): TokenSecret {
  const token = PREFIX + randomBytes(32).toString('base64url');
  return { token, tokenHash: hashToken(token), last4: token.slice(-4) };
}

/**
 * A plain SHA-256 is enough here: unlike a password, 32 random bytes can't be
 * guessed. It also lets a token be found by its hash.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** The token in an `Authorization: Bearer …` header, or null. */
export function readBearerToken(header: string | undefined): string | null {
  const [, token] = /^Bearer +(\S+)$/i.exec(header ?? '') ?? [];
  return token?.startsWith(PREFIX) ? token : null;
}
