// Adds to the root config. Its type-aware rules need to know which
// TypeScript project the linted files belong to.
module.exports = {
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
};
