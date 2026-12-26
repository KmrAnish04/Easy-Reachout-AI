// E2E tests delete every user, so they run against their own database and
// never the one in .env. This is the local Docker one from docker-compose.yml.
export const TEST_DATABASE_URL =
  'postgresql://postgres:postgres@localhost:5432/easyreachout_test';
