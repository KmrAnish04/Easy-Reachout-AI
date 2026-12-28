module.exports = {
  preset: 'ts-jest',
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  collectCoverageFrom: ['**/*.(t|j)s'],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/../test/no-database.ts'],
  moduleNameMapper: {
    '^@easy-reachout-ai/shared$': '<rootDir>/../../../packages/shared/src',
  },
  transformIgnorePatterns: ['node_modules/(?!(@nestjs/passport|@nestjs/jwt)/)'],
};
