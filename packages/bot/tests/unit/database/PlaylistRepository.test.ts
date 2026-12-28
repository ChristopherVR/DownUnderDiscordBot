import { describe, it, expect } from 'vitest';
import { GuildRepository } from '../../../src/database/repositories/GuildRepository';
import { HistoryRepository } from '../../../src/database/repositories/HistoryRepository';
import { PlaylistRepository } from '../../../src/database/repositories/PlaylistRepository';
import { useTestDatabase } from '../../helpers/database';

describe('PlaylistRepository', () => {
  const { exec } = useTestDatabase();
  const repo = new PlaylistRepository();

  const track = (title: string) => ({ title, duration: 60, url: `https://example.com/${title}`, platform: 'youtube' });

  /** A playlist holding `titles` in order, and the track ids by title. */
  const playlistWith = async (titles: string[]) => {
    const { id } = await repo.create({ userId: 'user-1', name: 'My Playlist' });
    const ids: Record<string, string> = {};
    for (const title of titles) ids[title] = (await repo.addTrack(id, track(title))).id;
    return { id, ids };
  };

  /** Titles in order; also asserts the positions are 0..n-1 with no gaps. */
  const order = async (playlistId: string) => {
    const { tracks } = (await repo.findById(playlistId))!;
    expect(tracks.map((t) => t.position)).toEqual(tracks.map((_, index) => index));
    return tracks.map((t) => t.title).join('');
  };

  describe('create', () => {
    it('should create a playlist with required fields', async () => {
      expect(await repo.create({ userId: 'user-1', name: 'My Playlist' })).toEqual({
        id: expect.any(String),
        userId: 'user-1',
        name: 'My Playlist',
        guildId: null,
        description: null,
        isPublic: false,
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
      });
    });

    it('should create a playlist with all optional fields', async () => {
      await new GuildRepository().findOrCreate('guild-1', 'Guild');
      const input = { userId: 'user-1', name: 'P', guildId: 'guild-1', description: 'A test', isPublic: true };
      expect(await repo.create(input)).toMatchObject(input);
    });
  });

  describe('findById', () => {
    it('should find a playlist with its tracks ordered by position', async () => {
      const { id, ids } = await playlistWith(['a', 'b', 'c']);
      await repo.reorderTrack(id, ids.a!, 2);
      expect((await repo.findById(id))!.tracks.map((t) => t.title)).toEqual(['b', 'c', 'a']);
    });

    it('should return null when playlist does not exist', async () => {
      expect(await repo.findById('missing')).toBeNull();
    });
  });

  describe('findAll and findByGuild', () => {
    const seed = async () => {
      const guilds = new GuildRepository();
      await guilds.findOrCreate('guild-1', 'One');
      await guilds.findOrCreate('guild-2', 'Two');
      await repo.create({ name: 'mine', userId: 'user-1', guildId: 'guild-1' });
      await repo.create({ name: 'private', userId: 'user-2', guildId: 'guild-1' });
      await repo.create({ name: 'public', userId: 'user-2', guildId: 'guild-1', isPublic: true });
      await repo.create({ name: 'elsewhere', userId: 'user-1', guildId: 'guild-2' });
      ['mine', 'private', 'public', 'elsewhere'].forEach((name, index) =>
        exec(`UPDATE Playlist SET updatedAt = '2026-01-01T00:00:0${index}.000Z' WHERE name = '${name}'`),
      );
    };
    const names = (playlists: { name: string }[]) => playlists.map((p) => p.name);

    it('should return everything, most recently updated first, without a userId', async () => {
      await seed();
      expect(names(await repo.findAll())).toEqual(['elsewhere', 'public', 'private', 'mine']);
      expect(names(await repo.findByGuild('guild-1'))).toEqual(['public', 'private', 'mine']);
    });

    it("should return the user's own and public playlists with a userId", async () => {
      await seed();
      expect(names(await repo.findAll('user-1'))).toEqual(['elsewhere', 'public', 'mine']);
      expect(names(await repo.findByGuild('guild-1', 'user-1'))).toEqual(['public', 'mine']);
    });
  });

  describe('addTrack', () => {
    it('should append at the next position, starting from 0', async () => {
      const { id } = await playlistWith([]);
      expect(await repo.addTrack(id, track('a'))).toMatchObject({ playlistId: id, position: 0, title: 'a' });
      expect(await repo.addTrack(id, track('b'))).toMatchObject({ position: 1 });
    });
  });

  describe('removeTrack', () => {
    it('should remove a track and close the gap', async () => {
      const { id, ids } = await playlistWith(['a', 'b', 'c', 'd']);
      await repo.removeTrack(id, ids.b!);
      expect(await order(id)).toBe('acd');
    });

    it('should close the gap in a playlist that was reordered', async () => {
      const { id, ids } = await playlistWith(['a', 'b', 'c', 'd', 'e']);
      await repo.reorderTrack(id, ids.a!, 3);
      await repo.removeTrack(id, ids.b!);
      expect(await order(id)).toBe('cdae');
    });

    it('should do nothing for a missing track or another playlist', async () => {
      const { id, ids } = await playlistWith(['a', 'b']);
      const other = await playlistWith(['x']);
      await repo.removeTrack(id, 'missing');
      await repo.removeTrack(other.id, ids.a!);
      expect(await order(id)).toBe('ab');
      expect(await order(other.id)).toBe('x');
    });
  });

  describe('reorderTrack', () => {
    it.each([
      ['a', 3, 'bcdae'],
      ['a', 4, 'bcdea'],
      ['e', 0, 'eabcd'],
      ['d', 1, 'adbce'],
      ['c', 2, 'abcde'],
    ])('should move %s to position %i', async (title, position, expected) => {
      const { id, ids } = await playlistWith(['a', 'b', 'c', 'd', 'e']);
      await repo.reorderTrack(id, ids[title]!, position);
      expect(await order(id)).toBe(expected);
    });

    it('should do nothing for a missing track or another playlist', async () => {
      const { id, ids } = await playlistWith(['a', 'b']);
      const other = await playlistWith(['x', 'y']);
      await repo.reorderTrack(id, 'missing', 1);
      await repo.reorderTrack(other.id, ids.a!, 1);
      expect(await order(id)).toBe('ab');
      expect(await order(other.id)).toBe('xy');
    });

    it('should not stall or fail other writes made at the same time', async () => {
      await new GuildRepository().findOrCreate('guild-1', 'Guild');
      const history = new HistoryRepository();
      const { id, ids } = await playlistWith(['a', 'b', 'c', 'd', 'e']);
      const other = await playlistWith(['x', 'y']);
      const started = Date.now();

      await Promise.all([
        repo.reorderTrack(id, ids.e!, 0),
        ...Array.from({ length: 10 }, (_, i) =>
          history.recordPlay({
            guildId: 'guild-1',
            userId: 'u',
            title: 't',
            duration: 1,
            url: `${i}`,
            platform: 'local',
          }),
        ),
        repo.reorderTrack(other.id, other.ids.y!, 0),
        repo.findById(id),
      ]);

      // The driver waits up to 5s for a lock, blocking the whole process.
      expect(Date.now() - started).toBeLessThan(2000);
      expect(await order(id)).toBe('eabcd');
      expect(await order(other.id)).toBe('yx');
      expect(await history.getHistory('guild-1')).toHaveLength(10);
    });
  });

  describe('update', () => {
    it('should change the given fields and leave the others', async () => {
      const { id } = await playlistWith([]);
      expect(await repo.update(id, { name: 'Renamed' })).toMatchObject({ name: 'Renamed', isPublic: false });
      expect(await repo.update(id, { name: undefined, description: 'D', isPublic: true })).toMatchObject({
        name: 'Renamed',
        description: 'D',
        isPublic: true,
      });
    });

    it('should reject when the playlist does not exist', async () => {
      await expect(repo.update('missing', { name: 'x' })).rejects.toThrow('not found');
    });
  });

  describe('delete', () => {
    it('should delete a playlist and its tracks', async () => {
      const { id, ids } = await playlistWith(['a']);
      await repo.delete(id);
      expect(await repo.findById(id)).toBeNull();
      // The id is free again only if the cascade removed the track.
      const other = await playlistWith([]);
      exec(
        `INSERT INTO PlaylistTrack (id, playlistId, position, title, duration, url, platform) VALUES ('${ids.a}', '${other.id}', 0, 'a', 1, 'u', 'local')`,
      );
    });

    it('should reject when the playlist does not exist', async () => {
      await expect(repo.delete('missing')).rejects.toThrow('not found');
    });
  });
});
