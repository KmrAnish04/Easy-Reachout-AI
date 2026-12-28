import { readFileSync } from 'fs';
import { resolve } from 'path';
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
      FRONTEND_URL: 'http://localhost:3000',
      TRUST_PROXY_HOPS: '1',
      PLATFORM_AI_ENABLED: 'false',
      PLATFORM_AI_DAILY_CAP_USD: '2.50',
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    const result = validateEnv(validConfig);

    expect(result).toEqual({
      ...validConfig,
      PORT: 3001,
      TRUST_PROXY_HOPS: 1,
      PLATFORM_AI_ENABLED: false,
      PLATFORM_AI_DAILY_CAP_USD: 2.5,
    });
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

    expect(result.PORT).toBe(3001);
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
      FRONTEND_URL: 'https://app.example.com',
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

  describe('PORT, FRONTEND_URL, proxies and JWT secrets', () => {
    const base = {
      ...aiKeys,
      DATABASE_URL:
        'postgresql://postgres:postgres@localhost:5432/easyreachout',
      JWT_SECRET: 'a-very-secure-secret-key-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'a-different-secure-refresh-secret-min-32-chars',
    };

    it('should default FRONTEND_URL outside production only', () => {
      expect(validateEnv(base).FRONTEND_URL).toBe('http://localhost:3000');
      expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).toThrow(
        'FRONTEND_URL: is required in production',
      );
    });

    it.each(['https://a.example/', 'https://a.example/app', 'a.example', ''])(
      'should reject %j as FRONTEND_URL',
      (FRONTEND_URL) => {
        expect(() => validateEnv({ ...base, FRONTEND_URL })).toThrow(
          'FRONTEND_URL: must look like',
        );
      },
    );

    it.each(['abc', '', '0', '65536', '30.5', '-1'])(
      'should reject %j as a port',
      (PORT) => {
        expect(() => validateEnv({ ...base, PORT })).toThrow('PORT: must be');
      },
    );

    it('should trust no proxy by default and reject other values', () => {
      expect(validateEnv(base).TRUST_PROXY_HOPS).toBe(0);
      expect(() => validateEnv({ ...base, TRUST_PROXY_HOPS: 'yes' })).toThrow(
        'TRUST_PROXY_HOPS: must be a whole number',
      );
    });

    it('should default the AI limits and reject unclear values', () => {
      expect(validateEnv(base)).toMatchObject({
        PLATFORM_AI_ENABLED: true,
        PLATFORM_AI_DAILY_CAP_USD: 5,
      });
      for (const PLATFORM_AI_ENABLED of ['no', 'FALSE', '0', '']) {
        expect(() => validateEnv({ ...base, PLATFORM_AI_ENABLED })).toThrow(
          'PLATFORM_AI_ENABLED',
        );
      }
      for (const PLATFORM_AI_DAILY_CAP_USD of ['', '$5', '-1', '1e3']) {
        expect(() =>
          validateEnv({ ...base, PLATFORM_AI_DAILY_CAP_USD }),
        ).toThrow('PLATFORM_AI_DAILY_CAP_USD: must be an amount');
      }
    });

    describe('with the secrets shown in .env.example', () => {
      const example = readFileSync(
        resolve(__dirname, '../../.env.example'),
        'utf8',
      );
      const shown = [
        ...example.matchAll(
          /^(?:JWT_SECRET=|JWT_REFRESH_SECRET=|# Example output: )(.+?)\r?$/gm,
        ),
      ].map((match) => match[1]);

      it('should find all three', () => expect(shown).toHaveLength(3));

      it.each(['JWT_SECRET', 'JWT_REFRESH_SECRET'])(
        'should reject them as %s in every environment, without printing them',
        (name) => {
          for (const value of shown) {
            for (const NODE_ENV of ['development', 'production', 'test']) {
              const validate = () =>
                validateEnv({
                  ...base,
                  NODE_ENV,
                  FRONTEND_URL: 'https://app.example.com',
                  [name]: value,
                });
              expect(validate).toThrow(`${name}: is an example value`);
              expect(validate).not.toThrow(value);
            }
          }
        },
      );
    });

    it('should reject identical JWT secrets without printing them', () => {
      const validate = () =>
        validateEnv({ ...base, JWT_REFRESH_SECRET: base.JWT_SECRET });

      expect(validate).toThrow(
        'JWT_REFRESH_SECRET: must be different from JWT_SECRET',
      );
      expect(validate).not.toThrow(base.JWT_SECRET);
    });
  });
});
