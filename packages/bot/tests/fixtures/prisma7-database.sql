-- A database written by the last release that used Prisma 7 (7.10.1, better-sqlite3 adapter).
-- Dumped from a real run; do not regenerate it with a newer Prisma.
CREATE TABLE "Guild" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
    "defaultVolume" INTEGER NOT NULL DEFAULT 65,
    "leaveOnEmpty" BOOLEAN NOT NULL DEFAULT true,
    "leaveOnEmptyCooldown" INTEGER NOT NULL DEFAULT 300000,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE TABLE "Playlist" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "guildId" TEXT,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Playlist_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "PlaylistTrack" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "playlistId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "artist" TEXT,
    "duration" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "thumbnail" TEXT,
    "platform" TEXT NOT NULL,
    "platformId" TEXT,
    "filePath" TEXT,
    "addedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlaylistTrack_playlistId_fkey" FOREIGN KEY ("playlistId") REFERENCES "Playlist" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "PlayHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "artist" TEXT,
    "duration" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "platformId" TEXT,
    "playedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    CONSTRAINT "PlayHistory_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "QueueSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "guildId" TEXT NOT NULL,
    "currentTrackUrl" TEXT,
    "currentPosition" INTEGER NOT NULL DEFAULT 0,
    "volume" INTEGER NOT NULL DEFAULT 65,
    "loopMode" TEXT NOT NULL DEFAULT 'off',
    "tracks" TEXT NOT NULL,
    "voiceChannelId" TEXT,
    "textChannelId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QueueSnapshot_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "UserPreferences" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "volume" INTEGER NOT NULL DEFAULT 65,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UserPreferences_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "CommandExecution" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "command" TEXT NOT NULL,
    "arguments" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "result" TEXT,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "TrackCache" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "platform" TEXT NOT NULL,
    "platformId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "artist" TEXT,
    "duration" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "thumbnail" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsed" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Playlist_guildId_userId_idx" ON "Playlist"("guildId", "userId");
CREATE INDEX "PlaylistTrack_playlistId_idx" ON "PlaylistTrack"("playlistId");
CREATE UNIQUE INDEX "PlaylistTrack_playlistId_position_key" ON "PlaylistTrack"("playlistId", "position");
CREATE INDEX "PlayHistory_guildId_playedAt_idx" ON "PlayHistory"("guildId", "playedAt");
CREATE INDEX "PlayHistory_userId_idx" ON "PlayHistory"("userId");
CREATE INDEX "QueueSnapshot_guildId_createdAt_idx" ON "QueueSnapshot"("guildId", "createdAt");
CREATE UNIQUE INDEX "UserPreferences_guildId_userId_key" ON "UserPreferences"("guildId", "userId");
CREATE INDEX "CommandExecution_command_idx" ON "CommandExecution"("command");
CREATE INDEX "CommandExecution_status_idx" ON "CommandExecution"("status");
CREATE INDEX "CommandExecution_timestamp_idx" ON "CommandExecution"("timestamp");
CREATE INDEX "TrackCache_lastUsed_idx" ON "TrackCache"("lastUsed");
CREATE UNIQUE INDEX "TrackCache_platform_platformId_key" ON "TrackCache"("platform", "platformId");
INSERT INTO "Guild" ("id", "name", "preferredLanguage", "defaultVolume", "leaveOnEmpty", "leaveOnEmptyCooldown", "createdAt", "updatedAt") VALUES ('g1', 'Guild', 'en', 40, 0, 300000, '2026-12-28T19:44:06.532+00:00', '2026-12-28T19:44:06.545+00:00');
INSERT INTO "Playlist" ("id", "guildId", "userId", "name", "description", "isPublic", "createdAt", "updatedAt") VALUES ('b08c0148-a33d-4758-ac67-cc57cb6771e0', 'g1', 'u1', 'P', NULL, 1, '2026-12-28T19:44:06.555+00:00', '2026-12-28T19:44:06.555+00:00');
INSERT INTO "PlaylistTrack" ("id", "playlistId", "position", "title", "artist", "duration", "url", "thumbnail", "platform", "platformId", "filePath", "addedAt") VALUES ('a55d3963-fcdc-4a1f-801f-7b306e166988', 'b08c0148-a33d-4758-ac67-cc57cb6771e0', 3, 'a', NULL, 1, 'a', NULL, 'local', NULL, NULL, '2026-12-28T19:44:06.571+00:00');
INSERT INTO "PlaylistTrack" ("id", "playlistId", "position", "title", "artist", "duration", "url", "thumbnail", "platform", "platformId", "filePath", "addedAt") VALUES ('8e800197-5757-4c37-b632-772b9fe3e1e6', 'b08c0148-a33d-4758-ac67-cc57cb6771e0', 0, 'b', NULL, 1, 'b', NULL, 'local', NULL, NULL, '2026-12-28T19:44:06.580+00:00');
INSERT INTO "PlaylistTrack" ("id", "playlistId", "position", "title", "artist", "duration", "url", "thumbnail", "platform", "platformId", "filePath", "addedAt") VALUES ('87ef266d-c29e-47ef-b6f9-a7025422094a', 'b08c0148-a33d-4758-ac67-cc57cb6771e0', 1, 'c', NULL, 1, 'c', NULL, 'local', NULL, NULL, '2026-12-28T19:44:06.589+00:00');
INSERT INTO "PlaylistTrack" ("id", "playlistId", "position", "title", "artist", "duration", "url", "thumbnail", "platform", "platformId", "filePath", "addedAt") VALUES ('5ad423f4-9273-4971-8762-7f714d96fb6c', 'b08c0148-a33d-4758-ac67-cc57cb6771e0', 2, 'd', NULL, 1, 'd', NULL, 'local', NULL, NULL, '2026-12-28T19:44:06.598+00:00');
INSERT INTO "PlaylistTrack" ("id", "playlistId", "position", "title", "artist", "duration", "url", "thumbnail", "platform", "platformId", "filePath", "addedAt") VALUES ('650f90f0-51ff-459a-bdad-d944c671c9f7', 'b08c0148-a33d-4758-ac67-cc57cb6771e0', 4, 'e', NULL, 1, 'e', NULL, 'local', NULL, NULL, '2026-12-28T19:44:06.606+00:00');
INSERT INTO "PlayHistory" ("id", "guildId", "userId", "title", "artist", "duration", "url", "platform", "platformId", "playedAt", "completedAt") VALUES ('d378d83e-b26b-437e-82d5-c567db6185a2', 'g1', 'u1', 'X', NULL, 3, 'x', 'local', NULL, '2026-12-28T19:44:06.650+00:00', NULL);
INSERT INTO "PlayHistory" ("id", "guildId", "userId", "title", "artist", "duration", "url", "platform", "platformId", "playedAt", "completedAt") VALUES ('95c29cc8-e7b8-44d4-8ede-85c19040606b', 'g1', 'u1', 'Y', NULL, 3, 'y', 'local', NULL, '2026-12-28T19:44:06.659+00:00', NULL);
INSERT INTO "PlayHistory" ("id", "guildId", "userId", "title", "artist", "duration", "url", "platform", "platformId", "playedAt", "completedAt") VALUES ('c1e2f36c-3c06-4639-8a59-c816f0385113', 'g1', 'u1', 'X', NULL, 3, 'x', 'local', NULL, '2026-12-28T19:44:06.667+00:00', NULL);
INSERT INTO "PlayHistory" ("id", "guildId", "userId", "title", "artist", "duration", "url", "platform", "platformId", "playedAt", "completedAt") VALUES ('28cc5b29-dc3d-4f2a-834b-4eed3f0cd28c', 'g1', 'u1', 'Z', NULL, 3, 'z', 'local', NULL, '2026-12-28T19:44:06.674+00:00', NULL);
INSERT INTO "QueueSnapshot" ("id", "guildId", "currentTrackUrl", "currentPosition", "volume", "loopMode", "tracks", "voiceChannelId", "textChannelId", "createdAt") VALUES ('f0608087-30a8-441a-a005-b388917bfab3', 'g1', NULL, 0, 65, 'off', '[{"title":"t","duration":1,"url":"u","platform":"local"}]', NULL, NULL, '2026-12-28T19:44:06.688+00:00');
INSERT INTO "CommandExecution" ("id", "command", "arguments", "status", "error", "result", "timestamp") VALUES ('c1', 'play', '{"q":1}', 'success', NULL, NULL, '2026-12-28T19:44:06.705+00:00');
INSERT INTO "TrackCache" ("id", "platform", "platformId", "title", "artist", "duration", "url", "thumbnail", "metadata", "createdAt", "lastUsed") VALUES ('8825183f-87ca-4425-b333-cff9b210eaad', 'youtube', 'v1', 'T', NULL, 5, 'u', NULL, '{"a":1}', '2026-12-28T19:44:06.698+00:00', '2026-12-28T19:44:06.698+00:00');
