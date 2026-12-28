import { DatabaseSync } from 'node:sqlite';
import sqlite from '@prisma/orm-sqlite/runtime';
import { contractFromJson } from '@prisma/orm-sqlite/static';
import type { Contract } from './generated/contract';
import contractJson from './generated/contract.json' with { type: 'json' };
import { databasePath } from './path.js';
import { SCHEMA_STATEMENTS } from './schema.js';
import { serializeActivities } from './serializeActivities.js';

function resolvePath(): string {
  return databasePath(process.env.DATABASE_URL || 'file:./prisma/dev.db');
}

function createClient() {
  return sqlite({
    contract: contractFromJson<Contract>(contractJson),
    path: resolvePath(),
    middleware: [serializeActivities()],
    // The signature is written by `prisma db init/update`. Databases here are
    // created by ensureSchema() instead, so they never carry one.
    verifyContractSignature: false,
  });
}

export type Database = ReturnType<typeof createClient>;

let database: Database | undefined;
let schemaEnsured = false;

export function getDatabase(): Database {
  database ??= createClient();
  return database;
}

/**
 * Create any missing tables/indexes so the bot works against a fresh database
 * without a separate `prisma db init` step. Only ever adds objects (every
 * statement is IF NOT EXISTS), so it's safe to run on an existing database,
 * including one created by a release that used Prisma 7.
 * Call once during startup, before serving requests.
 */
export async function ensureSchema(): Promise<void> {
  if (schemaEnsured) {
    return;
  }
  const connection = new DatabaseSync(resolvePath());
  try {
    for (const statement of SCHEMA_STATEMENTS) {
      connection.exec(statement);
    }
  } finally {
    connection.close();
  }
  schemaEnsured = true;
}

export async function disconnectDatabase(): Promise<void> {
  const open = database;
  database = undefined;
  schemaEnsured = false;
  await open?.close();
}
