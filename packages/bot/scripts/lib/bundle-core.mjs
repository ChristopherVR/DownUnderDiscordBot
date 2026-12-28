// Shared esbuild-bundle step used by both build-bundle.mjs (npm-publish
// artifact, external deps) and build-sidecar.mjs (Tauri sidecar artifact,
// deps installed for real alongside it). Produces the same bundled
// index.js/locales files either way; callers synthesize their own
// package.json since the two artifacts need different shapes.
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const pkgRoot = path.resolve(__dirname, '..', '..');
const require = createRequire(import.meta.url);
export const pkg = require(path.join(pkgRoot, 'package.json'));

// Inlined into the bundle instead of installed next to it: the private shared
// workspace package, and Prisma, which is plain JS (SQLite itself comes from
// node:sqlite) but would otherwise install its whole CLI toolchain as peers.
const isInlined = (name) =>
  name === 'discord-dashboard-shared' || name === 'temporal-polyfill' || name.startsWith('@prisma/');

export const external = Object.keys(pkg.dependencies).filter((name) => !isInlined(name));

/**
 * Bundles src/index.ts into `${outDir}/index.js` plus locales/.env
 * alongside it. Does not touch package.json - callers write their own.
 */
export async function bundleBotSource({ outDir }) {
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  await build({
    entryPoints: [path.join(pkgRoot, 'src', 'index.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outfile: path.join(outDir, 'index.js'),
    external,
    // Two things the banner needs to do:
    //  1. Shebang, so the bin entry is directly executable.
    //  2. A real `require` in scope - esbuild's ESM output wraps every
    //     externalized CJS `require()` call in a helper that uses `require` if present in scope and otherwise
    //     throws "Dynamic require ... is not supported". Native ESM has no
    //     ambient `require`, so this needs to be provided explicitly.
    banner: {
      js: "#!/usr/bin/env node\nimport { createRequire as __createRequire } from 'node:module';\nconst require = __createRequire(import.meta.url);",
    },
  });

  // Locale JSON files: resolveI18nLoadPath() (src/helpers/localesPath.ts)
  // looks for a `locales/` directory next to its own compiled location -
  // once bundled, that's this same outDir (see the comment on that function
  // for why the offset differs from the plain tsc build).
  const localesSrc = path.resolve(pkgRoot, '..', 'shared', 'src', 'localization', 'locales');
  await cp(localesSrc, path.join(outDir, 'locales'), { recursive: true });

  await cp(path.join(pkgRoot, '.env.example'), path.join(outDir, '.env.example')).catch(() => {});
}
