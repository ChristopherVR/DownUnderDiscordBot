import 'dotenv/config';
import { defineConfig as ormConfig } from '@prisma/orm-sqlite/config';
import { definePrismaConfig } from 'prisma/config';
import { databasePath } from './src/database/path';

export default definePrismaConfig({
  orm: ormConfig({
    contract: './prisma/schema.prisma',
    // Gitignored, and re-emitted by `pnpm db:generate` (run on postinstall).
    output: './src/database/generated',
    db: { connection: databasePath(process.env.DATABASE_URL || 'file:./data/bot.db') },
  }),
});
