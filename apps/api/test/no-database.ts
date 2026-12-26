// Unit tests mock the database. With this address, one that doesn't fails,
// instead of writing to the database in .env. Tests that need a real one are
// e2e tests, which have their own.
process.env.DATABASE_URL =
  'postgresql://unit-tests-must-not-use-a-database.invalid/none';
