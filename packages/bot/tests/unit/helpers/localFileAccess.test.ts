import { afterAll, beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
import type { Player } from 'discord-player';
import { LocalExtractor } from '../../../src/extractors/LocalExtractor';
import { parseLocalQuery, searchAs } from '../../../src/helpers/localFileAccess';

let base: string;
let inside: string;
let outside: string;

beforeAll(async () => {
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'local-access-')));
  await fs.mkdir(path.join(base, 'music'));
  inside = path.join(base, 'music', 'a.mp3');
  outside = path.join(base, 'private.mp3');
  await fs.writeFile(inside, '');
  await fs.writeFile(outside, '');
  vi.stubEnv('MUSIC_FOLDER_PATH', path.join(base, 'music'));
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await fs.rm(base, { recursive: true, force: true });
});

describe('parseLocalQuery', () => {
  it('recognizes media paths and file URLs only', () => {
    expect(parseLocalQuery(inside)).toBe(inside);
    expect(parseLocalQuery(pathToFileURL(inside).href)).toBe(inside);
    expect(parseLocalQuery('https://example.com/a.mp3')).toBeNull();
    expect(parseLocalQuery('some song')).toBeNull();
    expect(parseLocalQuery('100% song.mp3')).toBeNull();
  });
});

describe('playing local files', () => {
  const search = vi.fn();
  let player: Player;

  beforeEach(() => {
    // Run the real extractor the way discord-player does.
    const extractor = new LocalExtractor({} as never, {});
    search.mockReset().mockImplementation(async (query: string) => {
      const response = (await extractor.validate(query)) ? await extractor.handle(query, {}) : null;
      return { tracks: response?.tracks ?? [] };
    });
    player = { search } as unknown as Player;
  });

  const found = async (result: Promise<{ tracks: unknown[] }>) => (await result).tracks.length;

  it('lets everyone play files in the music folder', async () => {
    expect(await found(player.search(inside))).toBe(1);
    expect(await found(searchAs({ allowAnyPath: false }, player, pathToFileURL(inside).href))).toBe(1);
  });

  it('refuses other files by path, file URL and traversal', async () => {
    const traversal = `${path.dirname(inside)}${path.sep}..${path.sep}private.mp3`;
    for (const query of [outside, pathToFileURL(outside).href, traversal]) {
      expect(await found(searchAs({ allowAnyPath: false }, player, query))).toBe(0);
      // Callers that never heard of searchAs, such as slash commands.
      expect(await found(player.search(query))).toBe(0);
    }
  });

  it('lets the local operator play any file, without affecting concurrent searches', async () => {
    const [operator, other] = await Promise.all([
      found(searchAs({ allowAnyPath: true }, player, outside)),
      found(searchAs({ allowAnyPath: false }, player, outside)),
    ]);
    expect([operator, other]).toEqual([1, 0]);
  });

  it('keeps unrestricted file lookups out of the shared result cache', async () => {
    await searchAs({ allowAnyPath: true }, player, outside);
    expect(search).toHaveBeenLastCalledWith(outside, { ignoreCache: true });
    await searchAs({ allowAnyPath: true }, player, 'https://example.com/a.mp3');
    expect(search).toHaveBeenLastCalledWith('https://example.com/a.mp3', {});
  });
});
