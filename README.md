[![Down Under Music | Self-hosted music for Discord](docs/assets/banner.png)](https://christophervr.github.io/DownUnderDiscordBot/)

<p align="center">
  <a href="https://christophervr.github.io/DownUnderDiscordBot/"><strong>Project site</strong></a> &nbsp; · &nbsp;
  <a href="#quick-start"><strong>Quick start</strong></a> &nbsp; · &nbsp;
  <a href="https://christophervr.github.io/DownUnderDiscordBot/dashboard/"><strong>Open dashboard</strong></a> &nbsp; · &nbsp;
  <a href="#documentation"><strong>Documentation</strong></a>
</p>

# Down Under Discord Bot

Play music together in a Discord voice channel. Use slash commands in chat or open the live dashboard to search for songs, rearrange the queue and save playlists. You run the bot on your computer or server. The same dashboard works in a browser and in the Tauri desktop app.

[![CI](https://github.com/ChristopherVR/DownUnderDiscordBot/actions/workflows/ci.yml/badge.svg)](https://github.com/ChristopherVR/DownUnderDiscordBot/actions/workflows/ci.yml)
[![GitHub Pages](https://github.com/ChristopherVR/DownUnderDiscordBot/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ChristopherVR/DownUnderDiscordBot/actions/workflows/deploy-pages.yml)
[![Node 22+](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![pnpm 10](https://img.shields.io/badge/pnpm-10-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)

[![Dashboard with server activity, playback controls and a song playing locally](docs/assets/dashboard.png)](https://christophervr.github.io/DownUnderDiscordBot/#tour)

## Features

- **Search across sources.** Play YouTube, SoundCloud and local files. Spotify and Apple Music links use metadata to find a matching YouTube stream.
- **Choose where to listen.** Use **Local** for your speakers, **Bot** for Discord voice, or **Sync** for both.
- **Share the queue.** Drag tracks into order, shuffle, repeat or skip. WebSocket updates keep the dashboard in step with Discord.
- **Keep your library.** Save playlists and play history in SQLite. Browse local music by title or artist.
- **Manage your servers.** See player activity, switch the focused server, check bot instances and review command logs.

<details>
<summary><strong>Watch a search and playback demo</strong></summary>

![Adding two songs to the queue, searching for Down Under and starting playback](docs/assets/search-and-play.gif)

</details>

<details>
<summary><strong>Explore the dashboard</strong></summary>

| [Search](docs/assets/search.png)                                             | [Queue](docs/assets/queue.png)                                |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------- |
| ![Search results with playback and playlist actions](docs/assets/search.png) | ![Now playing and five tracks up next](docs/assets/queue.png) |
| **[Library](docs/assets/library.png)**                                       | **[Settings](docs/assets/settings.png)**                      |
| ![A saved playlist in the library](docs/assets/library.png)                  | ![Theme, accent and bot settings](docs/assets/settings.png)   |

These are [captures of the running dashboard](docs/assets/README.md) with sample songs and servers.

</details>

## Quick start

Install [Node.js 22.18+ or 24.11+](https://nodejs.org/), [pnpm 10](https://pnpm.io/) and [FFmpeg](https://ffmpeg.org/). Create a bot in the [Discord Developer Portal](https://discord.com/developers/applications) and invite it to your server with permission to join and speak in voice channels.

### 1. Install the workspace

```sh
git clone https://github.com/ChristopherVR/DownUnderDiscordBot.git
cd DownUnderDiscordBot
pnpm install
```

### 2. Configure the bot

Copy [`packages/bot/.env.example`](packages/bot/.env.example) to `packages/bot/.env`. Set these values for a single bot. Keep the token and signing secret private.

| Variable        | What to use                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------- |
| `CLIENT_TOKEN`  | Your Discord bot token                                                                                        |
| `GUILD_ID`      | Your Discord server ID                                                                                        |
| `JWT_SECRET`    | A unique random string of at least 32 characters                                                              |
| `PORT`          | `3000` by default                                                                                             |
| `DATABASE_URL`  | `file:./data/bot.db`                                                                                          |
| `STATE_BACKEND` | `memory` for a single instance, or `channel` with a valid `STATE_CHANNEL_ID` to coordinate multiple instances |

Set `MUSIC_FOLDER_PATH` to your music directory or remove the example path. See [environment variables](docs/bot.md#environment-variables) for optional settings.

### 3. Start the bot

```sh
pnpm db:push
pnpm --filter discord-bot dev
```

Leave this terminal running. Join a voice channel and use `/play` in Discord, or connect the dashboard below.

### 4. Choose a dashboard

| Where         | How to open it                                                                                                                                                                |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub Pages  | [Open the dashboard](https://christophervr.github.io/DownUnderDiscordBot/dashboard/) and enter your bot’s host and port.                                                      |
| Local browser | Run `pnpm --filter discord-bot-desktop dev:web` in another terminal. Open the URL Vite prints.                                                                                |
| Desktop       | Install [Rust](https://rustup.rs/) and the Tauri prerequisites, then run `pnpm dev:desktop`. The desktop app can also [run a bundled bot](docs/desktop.md#bundled-local-bot). |

## Hosted dashboard

The [Pages dashboard](https://christophervr.github.io/DownUnderDiscordBot/dashboard/) is a static client. Your browser connects directly to the bot and remembers the selected address. For a bot on this computer, enter `localhost` and the configured port, then select **Connect to Bot**. Remote hosts need HTTPS and secure WebSocket support.

If the browser blocks a local connection from GitHub Pages, use the local browser option above. The development server proxies `/api` and `/ws` to `http://localhost:3000` by default. Set `VITE_DEV_PROXY_TARGET` before starting Vite to use a different address.

## Architecture

```mermaid
flowchart LR
    Discord[Discord commands and voice] <--> Bot[Node.js bot]
    Browser[Browser dashboard] <-->|REST and WebSocket| Bot
    Desktop[Tauri desktop app] <-->|REST and WebSocket| Bot
    Bot <--> DB[(SQLite)]
    Sources[Music sources] --> Bot
```

[Bot](packages/bot) commands share a `CommandContext` across Discord interactions and dashboard requests. The [React frontend](packages/desktop) uses a platform layer for native features. Both packages consume [shared TypeScript types and translations](packages/shared).

## Documentation

| Guide                                      | Inside                                                              |
| ------------------------------------------ | ------------------------------------------------------------------- |
| [Bot](docs/bot.md)                         | Slash commands, REST API, WebSocket events, database and extractors |
| [Dashboard](docs/desktop.md)               | Tauri, browser mode, playback, themes and stores                    |
| [Infrastructure](docs/infrastructure.md)   | Docker, Azure Bicep, CI and deployment                              |
| [End-to-end tests](packages/e2e/README.md) | Playwright, test bot and fixtures                                   |
| [Site assets](docs/assets/README.md)       | Updating screenshots and the animated demo                          |

## Scripts reference

Run these from the repository root.

| Command                                       | Purpose                                |
| --------------------------------------------- | -------------------------------------- |
| `pnpm build`                                  | Build the shared package and bot       |
| `pnpm build:all`                              | Build all three application packages   |
| `pnpm --filter discord-bot start`             | Run the bot without watch mode         |
| `pnpm --filter discord-bot-desktop build:web` | Build the dashboard for a browser      |
| `pnpm test`                                   | Run shared, bot and desktop unit tests |
| `pnpm test:e2e`                               | Run the Playwright suite               |
| `pnpm lint`                                   | Check the bot and shared package       |
| `pnpm --filter discord-bot-desktop lint`      | Check the dashboard                    |
| `pnpm format:check`                           | Check formatting                       |
| `pnpm db:studio`                              | Browse the database with Prisma Studio |

## License

MIT
