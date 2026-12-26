import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { resolveAllowedPath } from '../../../src/helpers/libraryRoots';
import { resolveLocaleFile } from '../../../src/helpers/localesPath';

describe('resolveLocaleFile', () => {
  const dir = path.resolve('locales');

  it('resolves a language and namespace, with or without the extension', () => {
    const expected = path.join(dir, 'en', 'common.json');
    expect(resolveLocaleFile(dir, 'en', 'common')).toBe(expected);
    expect(resolveLocaleFile(dir, 'en', 'common.json')).toBe(expected);
  });

  it.each([
    ['..', 'package'],
    ['en', '../../package'],
    ['../locales-private', 'secrets'],
    [path.resolve('/etc'), 'config'],
  ])('rejects lng=%s ns=%s', (lng, ns) => {
    expect(resolveLocaleFile(dir, lng, ns)).toBeNull();
  });
});

describe('resolveAllowedPath', () => {
  let base: string;
  let root: string;

  beforeAll(async () => {
    base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'library-roots-')));
    root = path.join(base, 'music');
    await fs.mkdir(root);
    await fs.mkdir(path.join(base, 'music-private'));
    await fs.writeFile(path.join(root, 'a.mp3'), '');
    await fs.writeFile(path.join(base, 'secret.env'), '');
    await fs.writeFile(path.join(base, 'music-private', 'b.mp3'), '');
  });
  afterAll(() => fs.rm(base, { recursive: true, force: true }));

  it('returns the real path for the root and files inside it', async () => {
    expect(await resolveAllowedPath(root, [root])).toBe(root);
    expect(await resolveAllowedPath(path.join(root, '.', 'a.mp3'), [root])).toBe(path.join(root, 'a.mp3'));
  });

  it('accepts files when the root is a whole drive', async () => {
    const file = path.join(root, 'a.mp3');
    expect(await resolveAllowedPath(file, [path.parse(file).root])).toBe(file);
  });

  it('rejects traversal, sibling folders with the same prefix, missing files and empty roots', async () => {
    expect(await resolveAllowedPath(`${root}${path.sep}..${path.sep}secret.env`, [root])).toBeNull();
    expect(await resolveAllowedPath(path.join(base, 'music-private', 'b.mp3'), [root])).toBeNull();
    expect(await resolveAllowedPath(path.join(root, 'missing.mp3'), [root])).toBeNull();
    expect(await resolveAllowedPath(path.join(root, 'a.mp3'), [])).toBeNull();
  });
});
