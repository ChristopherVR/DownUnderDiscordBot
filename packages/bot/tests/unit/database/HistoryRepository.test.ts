import { describe, it, expect, beforeEach } from 'vitest';
import { GuildRepository } from '../../../src/database/repositories/GuildRepository';
import { HistoryRepository } from '../../../src/database/repositories/HistoryRepository';
import { useTestDatabase } from '../../helpers/database';

describe('HistoryRepository', () => {
  const { exec } = useTestDatabase();
  const repo = new HistoryRepository();

  beforeEach(async () => {
    const guilds = new GuildRepository();
    await guilds.findOrCreate('guild-1', 'One');
    await guilds.findOrCreate('guild-2', 'Two');
  });

  /** Record plays of `urls`, one second apart, the last one most recent. */
  const play = async (urls: string[], { guildId = 'guild-1', userId = 'user-1' } = {}) => {
    for (const [index, url] of urls.entries()) {
      const { id } = await repo.recordPlay({
        guildId,
        userId,
        title: `Song ${url}`,
        duration: 180,
        url,
        platform: 'youtube',
      });
      exec(`UPDATE PlayHistory SET playedAt = '2026-01-01T00:00:0${index}.000Z' WHERE id = '${id}'`);
    }
  };

  describe('recordPlay', () => {
    it('should create a play history record with required fields', async () => {
      const input = {
        guildId: 'guild-1',
        userId: 'user-1',
        title: 'Test Song',
        duration: 180,
        url: 'https://example.com/song',
        platform: 'youtube',
      };

      expect(await repo.recordPlay(input)).toEqual({
        ...input,
        id: expect.any(String),
        artist: null,
        platformId: null,
        playedAt: expect.any(Date),
        completedAt: null,
      });
    });

    it('should store all optional fields', async () => {
      const record = await repo.recordPlay({
        guildId: 'guild-1',
        userId: 'user-1',
        title: 'Test Song',
        artist: 'Artist',
        duration: 180,
        url: 'u',
        platform: 'spotify',
        platformId: 'sp-1',
      });
      expect(record).toMatchObject({ artist: 'Artist', platformId: 'sp-1' });
    });
  });

  describe('markCompleted', () => {
    it('should set the completedAt timestamp', async () => {
      await play(['a']);
      const [entry] = await repo.getHistory('guild-1');

      await repo.markCompleted(entry!.id);

      expect((await repo.getHistory('guild-1'))[0]!.completedAt).toBeInstanceOf(Date);
    });

    it('should reject when the entry does not exist', async () => {
      await expect(repo.markCompleted('missing')).rejects.toThrow('not found');
    });
  });

  describe('getHistory', () => {
    it("should return only the guild's history, newest first", async () => {
      await play(['a', 'b', 'c']);
      await play(['other'], { guildId: 'guild-2' });
      expect((await repo.getHistory('guild-1')).map((h) => h.url)).toEqual(['c', 'b', 'a']);
    });

    it('should apply custom limit and offset', async () => {
      await play(['a', 'b', 'c', 'd']);
      const page = await repo.getHistory('guild-1', { limit: 2, offset: 1 });
      expect(page.map((h) => h.url)).toEqual(['c', 'b']);
    });

    it('should filter by userId when provided', async () => {
      await play(['a']);
      await play(['b'], { userId: 'user-2' });
      expect((await repo.getHistory('guild-1', { userId: 'user-2' })).map((h) => h.url)).toEqual(['b']);
    });
  });

  describe('getRecentlyPlayed', () => {
    it('should return each url once, by its latest play', async () => {
      await play(['a', 'b', 'a', 'c']);
      const recent = await repo.getRecentlyPlayed('guild-1');
      expect(recent.map((h) => h.url)).toEqual(['c', 'a', 'b']);
      expect(recent[1]!.playedAt).toEqual(new Date('2026-01-01T00:00:02.000Z'));
    });

    it('should apply the limit after removing duplicates', async () => {
      await play(['a', 'b', 'b', 'b']);
      expect((await repo.getRecentlyPlayed('guild-1', 2)).map((h) => h.url)).toEqual(['b', 'a']);
    });
  });

  describe('getMostPlayed', () => {
    it('should count plays per url, highest first', async () => {
      await play(['a', 'b', 'b', 'c', 'b', 'c']);
      await play(['a', 'a', 'a', 'a'], { guildId: 'guild-2' });

      expect(await repo.getMostPlayed('guild-1')).toEqual([
        { url: 'b', title: 'Song b', artist: null, platform: 'youtube', play_count: 3 },
        { url: 'c', title: 'Song c', artist: null, platform: 'youtube', play_count: 2 },
        { url: 'a', title: 'Song a', artist: null, platform: 'youtube', play_count: 1 },
      ]);
    });

    it('should apply a custom limit', async () => {
      await play(['a', 'b', 'b']);
      expect((await repo.getMostPlayed('guild-1', 1)).map((h) => h.url)).toEqual(['b']);
    });
  });
});
