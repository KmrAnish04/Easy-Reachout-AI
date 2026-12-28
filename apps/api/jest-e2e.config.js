module.exports = {
  preset: 'ts-jest',
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.e2e-spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': ['ts-jest', {
      isolatedModules: true,
      // Lets ts-jest convert the ESM-only packages below.
      tsconfig: { allowJs: true },
      diagnostics: {
        warnOnly: true
      }
    }],
  },
  collectCoverageFrom: ['**/*.(t|j)s'],
  testEnvironment: 'node',
  globalSetup: '<rootDir>/test/global-setup.ts',
  setupFiles: ['<rootDir>/test/setup-env.ts'],
  maxWorkers: 1, // the files share one database and clear it
  moduleNameMapper: {
    '^@easy-reachout-ai/shared$': '<rootDir>/../../packages/shared/src',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(\\.pnpm|@nestjs/passport|@nestjs/jwt)/)',
  ],
  testTimeout: 30000, // E2E tests may take longer
};
