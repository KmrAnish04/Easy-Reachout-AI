import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { Environment } from '../../config/env.validation';
import { parseKeyRing } from './key-ring';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

/** The encrypted columns of an `ai_credentials` row. */
export interface EncryptedKey {
  encryptedKey: Buffer;
  iv: Buffer;
  authTag: Buffer;
  keyVersion: number;
}

/** Encrypts API keys for storage, and decrypts them for use. */
@Injectable()
export class KeyVaultService {
  private readonly keys: Map<number, Buffer>;
  private readonly activeVersion: number;

  constructor(config: ConfigService<Environment, true>) {
    this.keys = parseKeyRing(config.get('AI_KEY_ENC_KEYS', { infer: true }));
    this.activeVersion = Number(
      config.get('AI_KEY_ENC_ACTIVE_VERSION', { infer: true }),
    );
    this.masterKey(this.activeVersion);
  }

  encrypt(apiKey: string): EncryptedKey {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(
      ALGORITHM,
      this.masterKey(this.activeVersion),
      iv,
      { authTagLength: AUTH_TAG_BYTES },
    );
    const encryptedKey = Buffer.concat([
      cipher.update(apiKey, 'utf8'),
      cipher.final(),
    ]);

    return {
      encryptedKey,
      iv,
      authTag: cipher.getAuthTag(),
      keyVersion: this.activeVersion,
    };
  }

  /** Throws if the data was changed or the version's master key is gone. */
  decrypt({ encryptedKey, iv, authTag, keyVersion }: EncryptedKey): string {
    const decipher = createDecipheriv(
      ALGORITHM,
      this.masterKey(keyVersion),
      iv,
      // Without this, Node also accepts truncated (weaker) tags.
      { authTagLength: AUTH_TAG_BYTES },
    );
    decipher.setAuthTag(authTag);

    return Buffer.concat([
      decipher.update(encryptedKey),
      decipher.final(),
    ]).toString('utf8');
  }

  private masterKey(version: number): Buffer {
    const key = this.keys.get(version);
    if (!key) {
      throw new Error(`No master key for version ${version}`);
    }
    return key;
  }
}
