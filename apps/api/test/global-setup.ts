import { execSync } from 'child_process';
import { resolve } from 'path';
import { TEST_DATABASE_URL } from './test-database';

/** Creates the test database if needed, migrates it and loads the catalog. */
export default function globalSetup(): void {
  const options = {
    cwd: resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'pipe' as const,
  };
  execSync('pnpm exec prisma migrate deploy', options);
  execSync('pnpm run ai:sync-catalog', options);
}
