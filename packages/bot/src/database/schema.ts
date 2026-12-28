// Idempotent DDL that mirrors prisma/schema.prisma. Opening a SQLite file never
// creates tables on its own, and a bundled/standalone bot points at a fresh
// empty database with no Prisma CLI available. Running these statements at
// startup guarantees the tables exist before any query runs.
//
// GENERATED - do not hand-edit the statements. Regenerate after changing
// schema.prisma with: `pnpm db:generate`
export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS "CommandExecution" (
  "arguments" TEXT NOT NULL,
  "command" TEXT NOT NULL,
  "error" TEXT,
  "id" TEXT NOT NULL,
  "result" TEXT,
  "status" TEXT NOT NULL,
  "timestamp" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY ("id")
)`,
  `CREATE TABLE IF NOT EXISTS "Guild" (
  "createdAt" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "defaultVolume" INTEGER NOT NULL DEFAULT 65,
  "id" TEXT NOT NULL,
  "leaveOnEmpty" INTEGER NOT NULL DEFAULT 1,
  "leaveOnEmptyCooldown" INTEGER NOT NULL DEFAULT 300000,
  "name" TEXT NOT NULL,
  "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
  "updatedAt" TEXT NOT NULL,
  PRIMARY KEY ("id")
)`,
  `CREATE TABLE IF NOT EXISTS "PlayHistory" (
  "artist" TEXT,
  "completedAt" TEXT,
  "duration" INTEGER NOT NULL,
  "guildId" TEXT NOT NULL,
  "id" TEXT NOT NULL,
  "platform" TEXT NOT NULL,
  "platformId" TEXT,
  "playedAt" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "title" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "PlayHistory_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild" ("id") ON DELETE CASCADE ON UPDATE CASCADE
)`,
  `CREATE TABLE IF NOT EXISTS "Playlist" (
  "createdAt" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "description" TEXT,
  "guildId" TEXT,
  "id" TEXT NOT NULL,
  "isPublic" INTEGER NOT NULL DEFAULT 0,
  "name" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "Playlist_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild" ("id") ON DELETE CASCADE ON UPDATE CASCADE
)`,
  `CREATE TABLE IF NOT EXISTS "PlaylistTrack" (
  "addedAt" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "artist" TEXT,
  "duration" INTEGER NOT NULL,
  "filePath" TEXT,
  "id" TEXT NOT NULL,
  "platform" TEXT NOT NULL,
  "platformId" TEXT,
  "playlistId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "thumbnail" TEXT,
  "title" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "PlaylistTrack_playlistId_position_key" UNIQUE ("playlistId", "position"),
  CONSTRAINT "PlaylistTrack_playlistId_fkey" FOREIGN KEY ("playlistId") REFERENCES "Playlist" ("id") ON DELETE CASCADE ON UPDATE CASCADE
)`,
  `CREATE TABLE IF NOT EXISTS "QueueSnapshot" (
  "createdAt" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "currentPosition" INTEGER NOT NULL DEFAULT 0,
  "currentTrackUrl" TEXT,
  "guildId" TEXT NOT NULL,
  "id" TEXT NOT NULL,
  "loopMode" TEXT NOT NULL DEFAULT 'off',
  "textChannelId" TEXT,
  "tracks" TEXT NOT NULL,
  "voiceChannelId" TEXT,
  "volume" INTEGER NOT NULL DEFAULT 65,
  PRIMARY KEY ("id"),
  CONSTRAINT "QueueSnapshot_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild" ("id") ON DELETE CASCADE ON UPDATE CASCADE
)`,
  `CREATE TABLE IF NOT EXISTS "TrackCache" (
  "artist" TEXT,
  "createdAt" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "duration" INTEGER NOT NULL,
  "id" TEXT NOT NULL,
  "lastUsed" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "metadata" TEXT,
  "platform" TEXT NOT NULL,
  "platformId" TEXT NOT NULL,
  "thumbnail" TEXT,
  "title" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "TrackCache_platform_platformId_key" UNIQUE ("platform", "platformId")
)`,
  `CREATE TABLE IF NOT EXISTS "UserPreferences" (
  "createdAt" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "guildId" TEXT NOT NULL,
  "id" TEXT NOT NULL,
  "language" TEXT NOT NULL DEFAULT 'en',
  "updatedAt" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "volume" INTEGER NOT NULL DEFAULT 65,
  PRIMARY KEY ("id"),
  CONSTRAINT "UserPreferences_guildId_userId_key" UNIQUE ("guildId", "userId"),
  CONSTRAINT "UserPreferences_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild" ("id") ON DELETE CASCADE ON UPDATE CASCADE
)`,
  `CREATE INDEX IF NOT EXISTS "CommandExecution_command_idx" ON "CommandExecution" ("command")`,
  `CREATE INDEX IF NOT EXISTS "CommandExecution_status_idx" ON "CommandExecution" ("status")`,
  `CREATE INDEX IF NOT EXISTS "CommandExecution_timestamp_idx" ON "CommandExecution" ("timestamp")`,
  `CREATE INDEX IF NOT EXISTS "PlayHistory_guildId_playedAt_idx" ON "PlayHistory" ("guildId", "playedAt")`,
  `CREATE INDEX IF NOT EXISTS "PlayHistory_userId_idx" ON "PlayHistory" ("userId")`,
  `CREATE INDEX IF NOT EXISTS "PlaylistTrack_playlistId_idx" ON "PlaylistTrack" ("playlistId")`,
  `CREATE INDEX IF NOT EXISTS "Playlist_guildId_userId_idx" ON "Playlist" ("guildId", "userId")`,
  `CREATE INDEX IF NOT EXISTS "QueueSnapshot_guildId_createdAt_idx" ON "QueueSnapshot" ("guildId", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "TrackCache_lastUsed_idx" ON "TrackCache" ("lastUsed")`,
];
