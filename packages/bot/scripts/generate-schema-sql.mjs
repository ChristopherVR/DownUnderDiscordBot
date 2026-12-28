#!/usr/bin/env node
// Regenerates src/database/schema.ts (the SCHEMA_STATEMENTS array run at startup
// by ensureSchema()) from prisma/schema.prisma. Run this after changing the
// Prisma schema so the runtime bootstrap stays faithful to it:
//
//   pnpm db:generate
//
// It has `prisma db init` build a throwaway database from the emitted contract,
// reads the DDL back out of it, and makes each CREATE ... idempotent
// (IF NOT EXISTS) so it is safe to run on an existing database.
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { DatabaseSync } from 'node:sqlite';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, '..');
const outFile = path.join(pkgRoot, 'src', 'database', 'schema.ts');

const prismaPkgPath = createRequire(import.meta.url).resolve('prisma/package.json');
const prismaBin = path.join(path.dirname(prismaPkgPath), 'dist', 'prisma.js');

function readSchemaStatements() {
  const workDir = mkdtempSync(path.join(os.tmpdir(), 'discord-bot-schema-'));
  const dbPath = path.join(workDir, 'schema.db');
  try {
    execFileSync(process.execPath, [prismaBin, 'db', 'init', '--db', dbPath, '--no-advance-ref'], {
      cwd: pkgRoot,
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const db = new DatabaseSync(dbPath, { readOnly: true });
    try {
      // Tables first (indexes need them), skipping SQLite's own objects and the
      // bookkeeping tables the Prisma CLI adds.
      return db
        .prepare(
          `SELECT sql FROM sqlite_master
           WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' AND tbl_name NOT LIKE 'prisma\\_%' ESCAPE '\\'
           ORDER BY type = 'index', name`,
        )
        .all()
        .map((row) => String(row.sql));
    } finally {
      db.close();
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

const statements = readSchemaStatements().map((stmt) =>
  stmt
    .replace(/^CREATE TABLE /i, 'CREATE TABLE IF NOT EXISTS ')
    .replace(/^CREATE INDEX /i, 'CREATE INDEX IF NOT EXISTS ')
    .replace(/^CREATE UNIQUE INDEX /i, 'CREATE UNIQUE INDEX IF NOT EXISTS '),
);

if (statements.length === 0) {
  throw new Error('prisma db init created no tables; aborting');
}

const body = statements.map((stmt) => '  `' + stmt + '`,').join('\n');

const file = `// Idempotent DDL that mirrors prisma/schema.prisma. Opening a SQLite file never
// creates tables on its own, and a bundled/standalone bot points at a fresh
// empty database with no Prisma CLI available. Running these statements at
// startup guarantees the tables exist before any query runs.
//
// GENERATED - do not hand-edit the statements. Regenerate after changing
// schema.prisma with: \`pnpm db:generate\`
export const SCHEMA_STATEMENTS: string[] = [
${body}
];
`;

writeFileSync(outFile, file);
console.log(`Wrote ${statements.length} statements to ${path.relative(pkgRoot, outFile)}`);
