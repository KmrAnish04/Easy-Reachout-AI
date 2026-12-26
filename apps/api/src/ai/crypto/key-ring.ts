const KEY_BYTES = 32;
const ENTRY = /^([1-9]\d*):([A-Za-z0-9+/]{43}=?)$/;

/**
 * Parses `AI_KEY_ENC_KEYS` (`1:<base64 32 bytes>[,2:<...>]`) into master keys
 * by version. Errors name the entry's position, never its contents.
 */
export function parseKeyRing(value: string): Map<number, Buffer> {
  const keys = new Map<number, Buffer>();

  value.split(',').forEach((entry, index) => {
    const match = ENTRY.exec(entry.trim());
    if (!match) {
      throw new Error(
        `entry ${index + 1} must be <version>:<base64 of ${KEY_BYTES} bytes>`,
      );
    }
    const version = Number(match[1]);
    if (keys.has(version)) {
      throw new Error(`version ${version} is listed twice`);
    }
    keys.set(version, Buffer.from(match[2], 'base64'));
  });

  return keys;
}
