import { ConfigService } from '@nestjs/config';
import { Environment } from '../../config/env.validation';
import { KeyVaultService } from './key-vault.service';

const KEY_1 = Buffer.alloc(32, 1).toString('base64');
const KEY_2 = Buffer.alloc(32, 2).toString('base64');
const API_KEY = 'test-api-key-1234';

function createVault(keys: string, activeVersion: string) {
  return new KeyVaultService(
    new ConfigService<Environment, true>({
      AI_KEY_ENC_KEYS: keys,
      AI_KEY_ENC_ACTIVE_VERSION: activeVersion,
    }),
  );
}

describe('KeyVaultService', () => {
  const vault = createVault(`1:${KEY_1}`, '1');

  it('decrypts what it encrypted', () => {
    const stored = vault.encrypt(API_KEY);

    expect(stored.encryptedKey.toString('utf8')).not.toContain(API_KEY);
    expect(stored.iv).toHaveLength(12);
    expect(stored.authTag).toHaveLength(16);
    expect(stored.keyVersion).toBe(1);
    expect(vault.decrypt(stored)).toBe(API_KEY);
  });

  it('uses a new IV every time', () => {
    const first = vault.encrypt(API_KEY);
    const second = vault.encrypt(API_KEY);

    expect(first.iv.equals(second.iv)).toBe(false);
    expect(first.encryptedKey.equals(second.encryptedKey)).toBe(false);
  });

  it.each(['authTag', 'encryptedKey', 'iv'] as const)(
    'fails when %s was changed',
    (field) => {
      const stored = vault.encrypt(API_KEY);
      stored[field][0] ^= 1;

      expect(() => vault.decrypt(stored)).toThrow();
    },
  );

  it('rejects a truncated tag', () => {
    const stored = vault.encrypt(API_KEY);
    stored.authTag = stored.authTag.subarray(0, 4);

    expect(() => vault.decrypt(stored)).toThrow();
  });

  it('decrypts an old version after the active one moves on', () => {
    const old = vault.encrypt(API_KEY);
    const rotated = createVault(`1:${KEY_1},2:${KEY_2}`, '2');

    expect(rotated.decrypt(old)).toBe(API_KEY);
    expect(rotated.encrypt(API_KEY).keyVersion).toBe(2);
  });

  it('fails when the row version has no master key', () => {
    const stored = vault.encrypt(API_KEY);

    expect(() => createVault(`2:${KEY_2}`, '2').decrypt(stored)).toThrow(
      'No master key for version 1',
    );
  });

  it('fails to start when the active version has no key', () => {
    expect(() => createVault(`1:${KEY_1}`, '2')).toThrow(
      'No master key for version 2',
    );
  });
});
