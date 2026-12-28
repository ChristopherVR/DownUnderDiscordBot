import { mkdtempSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach } from 'vitest';
import { disconnectDatabase, ensureSchema } from '../../src/database/client';

/**
 * Give every test in the calling file its own SQLite file with the schema
 * applied. `initialSql` runs first, to start from an existing database.
 */
export function useTestDatabase(initialSql?: string): { exec: (sql: string) => void } {
  const originalUrl = process.env.DATABASE_URL;
  let dir: string;
  let file: string;

  const exec = (sql: string): void => {
    const db = new DatabaseSync(file);
    try {
      db.exec(sql);
    } finally {
      db.close();
    }
  };

  beforeEach(async () => {
    dir = mkdtempSync(path.join(os.tmpdir(), 'discord-bot-test-'));
    file = path.join(dir, 'test.db');
    process.env.DATABASE_URL = `file:${file}`;
    if (initialSql) exec(initialSql);
    await ensureSchema();
  });

  afterEach(async () => {
    await disconnectDatabase();
    if (originalUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalUrl;
    rmSync(dir, { recursive: true, force: true });
  });

  return { exec };
}
