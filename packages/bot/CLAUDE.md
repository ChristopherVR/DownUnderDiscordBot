# Bot package

## Command abstraction

Slash commands (`packages/bot/src/commands/`, 26 total) are driven through a `CommandContext` abstraction (`packages/bot/src/helpers/commands/`) that works identically whether invoked from a real Discord interaction or from the dashboard's `/api/commands/execute` endpoint. New commands should use `context.getString()`/`context.reply()`/etc. rather than reaching for the raw Discord interaction, so they stay usable from both surfaces.

## Music extractors

Custom `discord-player` extractors live in `packages/bot/src/extractors/` and are registered in `extractors/index.ts`. YouTube uses `youtubei.js` for search and metadata and `yt-dlp` for streaming (Innertube clients are only a fallback); Spotify and Apple Music resolve metadata then bridge to a matching YouTube stream (no premium accounts needed); SoundCloud and local files have their own extractors. See [docs/bot.md § Music Extractors](../../docs/bot.md#music-extractors) and the gotchas below before touching playback code.

## State coordination

`packages/bot/src/state/` (`StateCoordinator` + pluggable `IStateService` backends) lets multiple bot instances share presence/active-instance info over a Discord channel (`STATE_BACKEND=channel`) or in-memory (`STATE_BACKEND=memory`, used by E2E test mode). `/set-active` picks which instance actually handles playback for a guild.

## E2E test mode (bot side)

The bot has an inert-by-default test-mode runtime in `packages/bot/src/testMode/`, activated only with `E2E=true`:

- Skips real Discord login; `discordStub.ts` seeds `client.guilds.cache` with fixture guilds and emits `ClientReady`.
- `FixtureExtractor` replaces all real music extractors - search/play resolves to a 30s silent WAV instead of hitting real platforms.
- `queue.connect()` is monkey-patched to resolve with a synthetic ready voice connection (no real Discord voice/UDP handshake).
- `POST /test/reset` and `POST /test/seed` (registered via `registerTestRoutes`) clear/reseed Prisma tables and in-process player state.
- Everything else (Express routes, WebSocket, JWT auth, real Prisma queries, playlist CRUD) runs unmodified.

`packages/e2e` drives this via Playwright against the Vite dev server + bot in E2E mode; see [packages/e2e/README.md](../e2e/README.md) for fixture/page-object conventions before adding specs. Tauri-only flows (deep-link auth) are intentionally out of scope for this package.

## discord-player v7 + discord-voip gotchas

- Local file extractors **must** return `createReadStream(path)`, not the path string - a string return makes discord-player use `FFMPEG_ARGS_STRING`, which adds `-reconnect` flags that are only valid for HTTP(S) and fail silently on local files.
- `queue.connect()` resolves before voice is actually `Ready`. Always `waitForVoiceReady(queue)` (via `entersState()` from `discord-voip`) before `queue.node.play()`, or FFmpeg can finish before the AudioPlayer starts reading.
- `maxMissedFrames` defaults to 5 in discord-voip - pass `createAudioPlayer({ behaviors: { maxMissedFrames: 500 } })` via `queue.connect(channel, { audioPlayer })` for startup tolerance.
- `discord-voip` isn't fully re-exported by `discord-player`; depend on it directly for `entersState`/`VoiceConnectionStatus`.
- `skipFFmpeg: true` is the default Player option in v7, but it only takes effect when the stream format is `$fmt` in `{Opus, OggOpus, WebmOpus}` - plain strings and Readables still go through FFmpeg.
- `BaseExtractor.handle()` returns `ExtractorInfo`, not `SearchResult` - let TypeScript infer the type from `createResponse()` rather than annotating it.
- `ExtractorStreamable = Readable | string | { stream: Readable }` - don't over-annotate `stream()`'s return type explicitly.
