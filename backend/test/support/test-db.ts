import { execFileSync } from 'node:child_process';
import { schemaFromUrl } from '../../src/prisma/prisma.service.js';

/**
 * Database for the e2e tests: TEST_DATABASE_URL. The tests empty all tables,
 * so it must be a throwaway database (the Postgres container in CI) or at
 * least its own schema (e.g. `...?schema=e2e`). Without it, DB tests are skipped.
 */
export const testDatabaseUrl = process.env['TEST_DATABASE_URL'];

export function assertSafeTestDatabase(url: string): void {
  const schema = schemaFromUrl(url) ?? 'public';
  if (schema === 'public' && process.env['CI'] !== 'true') {
    throw new Error('Outside CI, TEST_DATABASE_URL must use its own schema, e.g. "?schema=e2e"');
  }
}

/** Applies all migrations to the test database. */
export function migrateTestDatabase(url: string): void {
  assertSafeTestDatabase(url);
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'ignore',
  });
}
