// Adds to the root config. Its type-aware rules need to know which
// TypeScript project the linted files belong to.
module.exports = {
  parserOptions: {
    project: './tsconfig.eslint.json',
    tsconfigRootDir: __dirname,
  },
  overrides: [
    {
      // Only repositories talk to the database: services hold the rules, and
      // controllers handle the request.
      files: ['src/**/*.ts'],
      excludedFiles: [
        'src/**/*.repository.ts',
        'src/**/*.spec.ts',
        'src/prisma/**',
        'src/ai/catalog/sync-catalog.ts', // a database script
      ],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {
                name: '@prisma/client',
                importNames: ['PrismaClient'],
                message: 'Query the database in a *.repository.ts file.',
              },
            ],
            patterns: [
              {
                group: ['**/prisma.service'],
                message: 'Query the database in a *.repository.ts file.',
              },
            ],
          },
        ],
      },
    },
    {
      // Tests use mocks and untyped HTTP responses, so the rules that guard
      // against `any` mostly report noise here. App code keeps them.
      files: ['src/**/*.spec.ts', 'test/**/*.ts'],
      rules: {
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/no-unsafe-argument': 'off',
        '@typescript-eslint/no-unsafe-assignment': 'off',
        '@typescript-eslint/no-unsafe-call': 'off',
        '@typescript-eslint/no-unsafe-member-access': 'off',
        '@typescript-eslint/no-unsafe-return': 'off',
        '@typescript-eslint/require-await': 'off',
        '@typescript-eslint/unbound-method': 'off',
      },
    },
  ],
};
