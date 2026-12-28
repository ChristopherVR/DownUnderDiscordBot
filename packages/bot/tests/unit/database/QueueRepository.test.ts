import { describe, it, expect, beforeEach } from 'vitest';
import { GuildRepository } from '../../../src/database/repositories/GuildRepository';
import { QueueRepository } from '../../../src/database/repositories/QueueRepository';
import { useTestDatabase } from '../../helpers/database';

describe('QueueRepository', () => {
  useTestDatabase();
  const repo = new QueueRepository();
  const track = (title: string) => ({ title, artist: 'A', duration: 60, url: `u/${title}`, platform: 'youtube' });

  beforeEach(async () => {
    const guilds = new GuildRepository();
    await guilds.findOrCreate('guild-1', 'One');
    await guilds.findOrCreate('guild-2', 'Two');
  });

  describe('saveSnapshot', () => {
    it('should store every field', async () => {
      const data = {
        currentTrackUrl: 'u/a',
        currentPosition: 30,
        volume: 0,
        loopMode: 'queue',
        voiceChannelId: 'vc',
        textChannelId: 'tc',
      };
      expect(await repo.saveSnapshot('guild-1', { ...data, tracks: [track('a')] })).toEqual({
        ...data,
        id: expect.any(String),
        guildId: 'guild-1',
        tracks: JSON.stringify([track('a')]),
        createdAt: expect.any(Date),
      });
    });

    it('should use default values for optional fields', async () => {
      expect(await repo.saveSnapshot('guild-1', { tracks: [] })).toMatchObject({
        currentTrackUrl: null,
        currentPosition: 0,
        volume: 65,
        loopMode: 'off',
        tracks: '[]',
        voiceChannelId: null,
        textChannelId: null,
      });
    });

    it("should replace the guild's previous snapshot only", async () => {
      await repo.saveSnapshot('guild-2', { tracks: [track('other')] });
      await repo.saveSnapshot('guild-1', { tracks: [track('old')] });
      await repo.saveSnapshot('guild-1', { tracks: [track('new')] });

      expect((await repo.getLatestSnapshot('guild-1'))!.parsedTracks).toEqual([track('new')]);
      expect((await repo.getLatestSnapshot('guild-2'))!.parsedTracks).toEqual([track('other')]);
    });
  });

  describe('getLatestSnapshot', () => {
    it('should return the snapshot with its tracks parsed in order', async () => {
      const saved = await repo.saveSnapshot('guild-1', { tracks: [track('a'), track('b')] });
      expect(await repo.getLatestSnapshot('guild-1')).toEqual({ ...saved, parsedTracks: [track('a'), track('b')] });
    });

    it('should return null when no snapshot exists', async () => {
      expect(await repo.getLatestSnapshot('guild-1')).toBeNull();
    });
  });

  describe('deleteSnapshots', () => {
    it('should delete the snapshots of one guild', async () => {
      await repo.saveSnapshot('guild-1', { tracks: [] });
      await repo.saveSnapshot('guild-2', { tracks: [] });
      await repo.deleteSnapshots('guild-1');
      expect(await repo.getLatestSnapshot('guild-1')).toBeNull();
      expect(await repo.getLatestSnapshot('guild-2')).not.toBeNull();
    });

    it('should not throw when no snapshots exist', async () => {
      await expect(repo.deleteSnapshots('guild-1')).resolves.toBeUndefined();
    });
  });
});
