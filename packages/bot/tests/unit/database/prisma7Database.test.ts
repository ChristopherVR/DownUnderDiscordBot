import type fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { CommandExecutionRepository } from '../../../src/database/repositories/CommandExecutionRepository';
import { GuildRepository } from '../../../src/database/repositories/GuildRepository';
import { HistoryRepository } from '../../../src/database/repositories/HistoryRepository';
import { PlaylistRepository } from '../../../src/database/repositories/PlaylistRepository';
import { QueueRepository } from '../../../src/database/repositories/QueueRepository';
import { TrackCacheRepository } from '../../../src/database/repositories/TrackCacheRepository';
import { useTestDatabase } from '../../helpers/database';

// tests/setup.ts mocks fs for every test file.
const { readFileSync } = await vi.importActual<typeof fs>('node:fs');
const sql = readFileSync(path.resolve(__dirname, '../../fixtures/prisma7-database.sql'), 'utf8');

// Users upgrade in place, so a database an earlier release wrote must keep working.
describe('a database created by a Prisma 7 release', () => {
  useTestDatabase(sql);

  it('should read every kind of stored value', async () => {
    expect(await new GuildRepository().findById('g1')).toEqual({
      id: 'g1',
      name: 'Guild',
      preferredLanguage: 'en',
      defaultVolume: 40,
      leaveOnEmpty: false,
      leaveOnEmptyCooldown: 300000,
      createdAt: new Date('2026-12-28T19:44:06.532Z'),
      updatedAt: new Date('2026-12-28T19:44:06.545Z'),
    });
    expect((await new QueueRepository().getLatestSnapshot('g1'))!.parsedTracks).toHaveLength(1);
    expect(await new TrackCacheRepository().get('youtube', 'v1')).toMatchObject({ title: 'T', metadata: '{"a":1}' });
    expect(await new CommandExecutionRepository().getExecution('c1')).toMatchObject({ arguments: { q: 1 } });
  });

  it('should sort old and new rows together by date', async () => {
    const history = new HistoryRepository();
    await history.recordPlay({ guildId: 'g1', userId: 'u1', title: 'N', duration: 1, url: 'new', platform: 'local' });
    const urls = (await history.getHistory('g1')).map((h) => h.url).filter((url) => url !== 'new');
    expect(urls).toEqual(['z', 'x', 'y', 'x']);
    expect((await history.getMostPlayed('g1', 1))[0]).toMatchObject({ url: 'x', play_count: 2 });
  });

  it('should update, reorder and delete existing rows', async () => {
    const playlists = new PlaylistRepository();
    const [playlist] = await playlists.findByGuild('g1');
    const titles = async () => (await playlists.findById(playlist!.id))!.tracks.map((t) => t.title).join('');
    const idOf = async (title: string) =>
      (await playlists.findById(playlist!.id))!.tracks.find((t) => t.title === title)!.id;
    expect(await titles()).toBe('bcdae');

    await playlists.reorderTrack(playlist!.id, await idOf('e'), 0);
    await playlists.removeTrack(playlist!.id, await idOf('c'));
    await playlists.addTrack(playlist!.id, { title: 'f', duration: 1, url: 'f', platform: 'local' });
    expect(await titles()).toBe('ebdaf');

    await playlists.delete(playlist!.id);
    expect(await playlists.findById(playlist!.id)).toBeNull();
  });
});
