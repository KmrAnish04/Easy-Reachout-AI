import { validateEnv } from './env.validation';

const aiKeys = {
  AI_KEY_ENC_KEYS: `1:${Buffer.alloc(32, 1).toString('base64')}`,
  AI_KEY_ENC_ACTIVE_VERSION: '1',
};

describe('validateEnv', () => {
  it('should pass validation with all required variables', () => {
    const validConfig = {
      ...aiKeys,
      NODE_ENV: 'development',
      PORT: '3001',
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    const result = validateEnv(validConfig);

    expect(result).toEqual(validConfig);
  });

  it('should default NODE_ENV to development when not provided', () => {
    const config = {
      ...aiKeys,
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    const result = validateEnv(config);

    expect(result.NODE_ENV).toBe('development');
  });

  it('should default PORT to 3001 when not provided', () => {
    const config = {
      ...aiKeys,
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    const result = validateEnv(config);

    expect(result.PORT).toBe('3001');
  });

  it('should fail when DATABASE_URL is missing', () => {
    const invalidConfig = {
      NODE_ENV: 'development',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    expect(() => validateEnv(invalidConfig)).toThrow(
      '❌ Environment validation failed:\nDATABASE_URL: Required',
    );
  });

  it('should fail when JWT_SECRET is too short', () => {
    const invalidConfig = {
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'short',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    expect(() => validateEnv(invalidConfig)).toThrow(
      '❌ Environment validation failed:\nJWT_SECRET: JWT_SECRET must be at least 32 characters',
    );
  });

  it('should fail with multiple validation errors', () => {
    const invalidConfig = {
      JWT_SECRET: 'short',
    };

    expect(() => validateEnv(invalidConfig)).toThrow(
      '❌ Environment validation failed:',
    );
    expect(() => validateEnv(invalidConfig)).toThrow('DATABASE_URL: Required');
    expect(() => validateEnv(invalidConfig)).toThrow(
      'JWT_SECRET: JWT_SECRET must be at least 32 characters',
    );
  });

  it('should accept production and test NODE_ENV values', () => {
    const configProduction = {
      ...aiKeys,
      NODE_ENV: 'production',
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    const configTest = {
      ...aiKeys,
      NODE_ENV: 'test',
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    expect(() => validateEnv(configProduction)).not.toThrow();
    expect(() => validateEnv(configTest)).not.toThrow();
  });

  it('should reject invalid NODE_ENV values', () => {
    const invalidConfig = {
      NODE_ENV: 'staging',
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    expect(() => validateEnv(invalidConfig)).toThrow(
      '❌ Environment validation failed:',
    );
  });

  it('should fail when JWT_REFRESH_SECRET is missing', () => {
    const invalidConfig = {
      NODE_ENV: 'development',
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
    };

    expect(() => validateEnv(invalidConfig)).toThrow(
      '❌ Environment validation failed:\nJWT_REFRESH_SECRET: Required',
    );
  });

  it('should fail when JWT_REFRESH_SECRET is too short', () => {
    const invalidConfig = {
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'short',
    };

    expect(() => validateEnv(invalidConfig)).toThrow(
      '❌ Environment validation failed:\nJWT_REFRESH_SECRET: JWT_REFRESH_SECRET must be at least 32 characters',
    );
  });

  it('should fail when both JWT secrets are missing', () => {
    const invalidConfig = {
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
    };

    expect(() => validateEnv(invalidConfig)).toThrow(
      '❌ Environment validation failed:',
    );
    expect(() => validateEnv(invalidConfig)).toThrow('JWT_SECRET: Required');
    expect(() => validateEnv(invalidConfig)).toThrow(
      'JWT_REFRESH_SECRET: Required',
    );
  });

  it.each([
    ['missing', undefined, 'AI_KEY_ENC_KEYS: Required'],
    ['short', `1:${Buffer.alloc(16).toString('base64')}`, 'entry 1 must be'],
    ['unversioned', Buffer.alloc(32).toString('base64'), 'entry 1 must be'],
    [
      'duplicated',
      `${aiKeys.AI_KEY_ENC_KEYS},${aiKeys.AI_KEY_ENC_KEYS}`,
      'version 1 is listed twice',
    ],
  ])('should fail when the master key is %s', (_case, keys, message) => {
    const config = {
      ...aiKeys,
      AI_KEY_ENC_KEYS: keys,
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    expect(() => validateEnv(config)).toThrow(message);
  });

  it('should fail when the active version has no key', () => {
    const config = {
      ...aiKeys,
      AI_KEY_ENC_ACTIVE_VERSION: '2',
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    expect(() => validateEnv(config)).toThrow(
      'AI_KEY_ENC_ACTIVE_VERSION: has no key in AI_KEY_ENC_KEYS',
    );
  });
});
