import { AsyncLocalStorage } from 'async_hooks';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Request } from 'express';
import type { Player, SearchResult } from 'discord-player';
import type { AuthedRequest } from '../routes/auth.js';
import { LIBRARY_ROOTS, resolveAllowedPath } from './libraryRoots.js';

export const MEDIA_EXTENSIONS = new Set(
  '.mp3 .flac .wav .ogg .m4a .aac .wma .opus .webm .mp4 .mkv .avi .mov .flv .ogv .3gp'.split(' '),
);

/** Whether the current search may open any file on disk. Only set for the
 *  duration of a single search, and denied by default, so every caller of
 *  player.search() is confined unless it explicitly opts in. */
const anyPathAllowed = new AsyncLocalStorage<boolean>();

/** The quick-connect identity is only issued to clients on the bot's own
 *  machine, so it may play files from anywhere on that disk (the desktop app
 *  lets its user pick any folder). */
export const isLocalOperator = (req: Request): boolean => (req as Partial<AuthedRequest>).auth?.userId === 'local';

/** The file path a player query refers to, or null if it is not a local file
 *  query. Does not check that the file exists or may be played. */
export function parseLocalQuery(query: string): string | null {
  try {
    if (/^file:\/\//i.test(query)) return fileURLToPath(query);
    if (/^https?:/i.test(query)) return null;
    let filePath = decodeURIComponent(query);
    // Strip leading slash from Windows paths like /D:/Music/...
    if (process.platform === 'win32' && /^\/[a-zA-Z]:/.test(filePath)) filePath = filePath.slice(1);
    return MEDIA_EXTENSIONS.has(path.extname(filePath).toLowerCase()) ? filePath : null;
  } catch {
    return null;
  }
}

/** Returns the path to open for `filePath`, or null if it does not exist or
 *  is outside the uploads and music folders the current search may use. */
export async function resolvePlayableFile(filePath: string): Promise<string | null> {
  if (anyPathAllowed.getStore()) {
    return fs.access(filePath).then(
      () => filePath,
      () => null,
    );
  }
  const folders = ['uploads', process.env.MUSIC_FOLDER_PATH].filter((folder) => folder !== undefined && folder !== '');
  const roots = await Promise.all(folders.map((folder) => fs.realpath(folder as string).catch(() => null)));
  return resolveAllowedPath(filePath, [...roots.filter((root) => root !== null), ...LIBRARY_ROOTS]);
}

/** player.search() on behalf of `req`: the local operator may play any file
 *  on disk, everyone else only uploads and the configured music folders. */
export function searchAs(
  { allowAnyPath }: { allowAnyPath: boolean },
  player: Player,
  query: string,
  options: NonNullable<Parameters<Player['search']>[1]> = {},
): Promise<SearchResult> {
  // The player caches results by file path without knowing who asked, so an
  // unrestricted file lookup must not leave an entry for others to hit.
  const ignoreCache = allowAnyPath && parseLocalQuery(query) !== null;
  return anyPathAllowed.run(allowAnyPath, () =>
    player.search(query, ignoreCache ? { ...options, ignoreCache } : options),
  );
}
