import { TEST_DATABASE_URL } from './test-database';

// Set before the app loads .env, which doesn't override it.
process.env.DATABASE_URL = TEST_DATABASE_URL;

// Test-only login secrets, so the tests also run without a .env, as in CI.
process.env.JWT_SECRET = 'e2e-only-access-secret-0123456789abcdef';
process.env.JWT_REFRESH_SECRET = 'e2e-only-refresh-secret-0123456789abcdef';

// Test-only master key, so e2e tests don't depend on the one in .env.
process.env.AI_KEY_ENC_KEYS = `1:${Buffer.alloc(32, 7).toString('base64')}`;
process.env.AI_KEY_ENC_ACTIVE_VERSION = '1';

// The limits in .env must not decide whether tests pass.
process.env.PLATFORM_AI_ENABLED = 'true';
process.env.PLATFORM_AI_DAILY_CAP_USD = '5';
