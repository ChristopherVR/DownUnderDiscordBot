# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

A multi-platform Discord music bot with a Tauri desktop dashboard. pnpm monorepo with four workspace packages:

- **`packages/bot`** - Node.js/TypeScript Discord bot (discord.js + discord-player) + Express REST/WebSocket API server. Runs standalone; SQLite via Prisma.
- **`packages/desktop`** - Tauri v2 app (Rust shell + React 19 frontend). Connects to a bot over HTTP/WebSocket; can optionally run its own bundled copy as a background sidecar too (Settings > "Run Bot Locally", Tauri only - see `docs/desktop.md` § Bundled Local Bot). The frontend also runs standalone in a plain browser (see `packages/desktop/CLAUDE.md`).
- **`packages/shared`** (`discord-dashboard-shared`) - Shared TypeScript types and i18next localization, built to `dist/` and consumed by both bot and desktop.
- **`packages/e2e`** (`discord-bot-e2e`) - Playwright end-to-end suite driving the desktop web UI against a real bot running in test mode.

The bot exposes a REST + WebSocket API on port 3001; the desktop app is purely a client of that API, so the bot can run on a server while the dashboard runs anywhere.

Full reference docs: [docs/bot.md](docs/bot.md) (commands, REST API, WebSocket protocol, DB schema, extractors), [docs/desktop.md](docs/desktop.md) (Tauri/React architecture, stores, pages), [docs/infrastructure.md](docs/infrastructure.md) (Docker, Azure Bicep, CI/CD).

## Commands

Standard scripts are in the root and per-package `package.json` files. What they don't tell you:

- `packages/shared` must be built before the bot or desktop will type-check against it (`postinstall` does this automatically).
- Single test file: `pnpm --filter discord-bot test -- path/to.test.ts`. Single e2e spec: `pnpm --filter discord-bot-e2e test -- playback-controls.spec.ts` (run `install-browsers` once first).
- Desktop frontend without Rust/Tauri: `pnpm --filter discord-bot-desktop dev:web`.
- The husky `pre-commit` hook runs `lint-staged` (oxlint + oxfmt check on staged files, no tests) - don't bypass with `--no-verify`. `pnpm precommit` is the fuller manual check (lint + format:check + test).

Package-specific notes live in `packages/bot/CLAUDE.md` and `packages/desktop/CLAUDE.md`.

## Other conventions

- Shared `Track` type uses `thumbnail` (not `cover`).
- `packages/bot/src/database/generated/` is generated Prisma contract output, don't hand-edit; run `pnpm --filter discord-bot db:generate` after schema changes. It's also excluded from oxlint.
- Windows shells: quote paths containing backslashes.
- No em dashes anywhere in this repo: code, comments, docs, commit messages. Use a comma, period, parentheses, or a hyphen instead.
