import { and, or } from '@prisma/orm-sqlite/orm-client';
import { getDatabase, type Database } from '../client.js';
import type { Playlist, PlaylistTrack } from '../models.js';

export interface CreatePlaylistInput {
  guildId?: string;
  userId: string;
  name: string;
  description?: string;
  isPublic?: boolean;
}

export interface AddTrackInput {
  title: string;
  artist?: string;
  duration: number;
  url: string;
  thumbnail?: string;
  platform: string;
  platformId?: string;
  filePath?: string;
}

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

// SQLite checks UNIQUE(playlistId, position) after every row, not at the end of
// the statement, so shifting neighbours in place can collide. Positions are
// moved in two steps instead: each row is parked at a negative stand-in for its
// new position, then settlePositions() turns all of them positive.
const parked = (position: number) => -position - 1;

async function shiftPositions(
  tx: Transaction,
  playlistId: string,
  { from, to = Number.MAX_SAFE_INTEGER, by }: { from: number; to?: number; by: 1 | -1 },
): Promise<void> {
  await tx.orm.PlaylistTrack.where({ playlistId })
    .where((t) => and(t.position.gte(from), t.position.lte(to)))
    .updateAll((t, { fns }) => ({
      position: fns.raw`-(${t.position} + ${by}) - 1`.returns('sqlite/integer@1'),
    }));
}

async function settlePositions(tx: Transaction, playlistId: string): Promise<void> {
  await tx.orm.PlaylistTrack.where({ playlistId })
    .where((t) => t.position.lt(0))
    .updateAll((t, { fns }) => ({ position: fns.raw`-${t.position} - 1`.returns('sqlite/integer@1') }));
}

export class PlaylistRepository {
  private get db() {
    return getDatabase();
  }

  async create(input: CreatePlaylistInput): Promise<Playlist> {
    return this.db.orm.Playlist.create(input);
  }

  async findById(id: string): Promise<(Playlist & { tracks: PlaylistTrack[] }) | null> {
    return this.db.orm.Playlist.include('tracks', (tracks) => tracks.orderBy((t) => t.position.asc())).first({ id });
  }

  async findAll(userId?: string): Promise<Playlist[]> {
    return this.db.orm.Playlist.with((q) => userId && q.where((p) => or(p.userId.eq(userId), p.isPublic.eq(true))))
      .orderBy((p) => p.updatedAt.desc())
      .all();
  }

  async findByGuild(guildId: string, userId?: string): Promise<Playlist[]> {
    return this.db.orm.Playlist.where({ guildId })
      .with((q) => userId && q.where((p) => or(p.userId.eq(userId), p.isPublic.eq(true))))
      .orderBy((p) => p.updatedAt.desc())
      .all();
  }

  async addTrack(playlistId: string, track: AddTrackInput): Promise<PlaylistTrack> {
    const { last } = await this.db.orm.PlaylistTrack.where({ playlistId }).aggregate((a) => ({
      last: a.max('position'),
    }));
    const position = (last ?? -1) + 1;

    return this.db.orm.PlaylistTrack.create({ playlistId, position, ...track });
  }

  async removeTrack(playlistId: string, trackId: string): Promise<void> {
    const track = await this.db.orm.PlaylistTrack.first({ id: trackId });
    if (!track || track.playlistId !== playlistId) return;

    await this.db.transaction(async (tx) => {
      await tx.orm.PlaylistTrack.where({ id: trackId }).deleteAll();
      await shiftPositions(tx, playlistId, { from: track.position + 1, by: -1 });
      await settlePositions(tx, playlistId);
    });
  }

  async reorderTrack(playlistId: string, trackId: string, newPosition: number): Promise<void> {
    const track = await this.db.orm.PlaylistTrack.first({ id: trackId });
    if (!track || track.playlistId !== playlistId) return;

    const oldPosition = track.position;
    if (oldPosition === newPosition) return;

    await this.db.transaction(async (tx) => {
      await tx.orm.PlaylistTrack.where({ id: trackId }).updateAll({ position: parked(newPosition) });

      if (newPosition > oldPosition) {
        await shiftPositions(tx, playlistId, { from: oldPosition + 1, to: newPosition, by: -1 });
      } else {
        await shiftPositions(tx, playlistId, { from: newPosition, to: oldPosition - 1, by: 1 });
      }

      await settlePositions(tx, playlistId);
    });
  }

  async update(
    playlistId: string,
    data: Partial<Pick<Playlist, 'name' | 'description' | 'isPublic'>>,
  ): Promise<Playlist> {
    const playlist = await this.db.orm.Playlist.where({ id: playlistId }).updateFirst(data);
    if (!playlist) throw new Error(`Playlist ${playlistId} not found`);
    return playlist;
  }

  async delete(playlistId: string): Promise<void> {
    const deleted = await this.db.orm.Playlist.where({ id: playlistId }).deleteAndCount();
    if (deleted === 0) throw new Error(`Playlist ${playlistId} not found`);
  }
}
