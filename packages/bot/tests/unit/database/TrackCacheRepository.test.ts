import { describe, it, expect } from 'vitest';
import { TrackCacheRepository } from '../../../src/database/repositories/TrackCacheRepository';
import { useTestDatabase } from '../../helpers/database';

describe('TrackCacheRepository', () => {
  const { exec } = useTestDatabase();
  const repo = new TrackCacheRepository();
  const input = { platform: 'youtube', platformId: 'yt-1', title: 'Song', duration: 200, url: 'https://yt/1' };

  const age = (platformId: string, days: number) =>
    exec(
      `UPDATE TrackCache SET lastUsed = '${new Date(Date.now() - days * 86_400_000).toISOString()}' WHERE platformId = '${platformId}'`,
    );

  describe('get', () => {
    it('should return the cached track and update lastUsed', async () => {
      const cached = await repo.set(input);
      age('yt-1', 10);

      await repo.get('youtube', 'yt-1');

      const { lastUsed, ...rest } = (await repo.get('youtube', 'yt-1'))!;
      expect(rest).toEqual({ ...cached, lastUsed: undefined });
      expect(Date.now() - lastUsed.getTime()).toBeLessThan(60_000);
    });

    it('should match both platform and platformId', async () => {
      await repo.set(input);
      expect(await repo.get('spotify', 'yt-1')).toBeNull();
      expect(await repo.get('youtube', 'yt-2')).toBeNull();
    });
  });

  describe('set', () => {
    it('should create an entry without optional fields', async () => {
      expect(await repo.set(input)).toEqual({
        ...input,
        id: expect.any(String),
        artist: null,
        thumbnail: null,
        metadata: null,
        createdAt: expect.any(Date),
        lastUsed: expect.any(Date),
      });
    });

    it('should update the existing entry for the same platform and id', async () => {
      const first = await repo.set({ ...input, artist: 'Artist' });
      const second = await repo.set({ ...input, title: 'Renamed', thumbnail: 't.png', metadata: { views: 1 } });

      expect(second).toMatchObject({
        id: first.id,
        title: 'Renamed',
        artist: 'Artist',
        thumbnail: 't.png',
        metadata: '{"views":1}',
      });
    });
  });

  describe('cleanup', () => {
    it('should delete entries unused for 30 days by default', async () => {
      await repo.set(input);
      await repo.set({ ...input, platformId: 'yt-2' });
      age('yt-1', 31);
      age('yt-2', 29);

      expect(await repo.cleanup()).toBe(1);
      expect(await repo.get('youtube', 'yt-1')).toBeNull();
      expect(await repo.get('youtube', 'yt-2')).not.toBeNull();
    });

    it('should accept a custom number of days', async () => {
      await repo.set(input);
      age('yt-1', 8);
      expect(await repo.cleanup(7)).toBe(1);
    });

    it('should return 0 when nothing is old enough', async () => {
      await repo.set(input);
      expect(await repo.cleanup()).toBe(0);
    });
  });
});
