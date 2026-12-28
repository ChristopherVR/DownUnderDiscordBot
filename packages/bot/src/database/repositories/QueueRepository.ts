import { getDatabase } from '../client.js';
import type { QueueSnapshot } from '../models.js';

export interface QueueTrackData {
  title: string;
  artist?: string;
  duration: number;
  url: string;
  thumbnail?: string;
  platform: string;
}

export class QueueRepository {
  private get db() {
    return getDatabase();
  }

  async saveSnapshot(
    guildId: string,
    data: {
      currentTrackUrl?: string;
      currentPosition?: number;
      volume?: number;
      loopMode?: string;
      tracks: QueueTrackData[];
      voiceChannelId?: string;
      textChannelId?: string;
    },
  ): Promise<QueueSnapshot> {
    // Delete old snapshots for this guild (keep only latest)
    await this.deleteSnapshots(guildId);

    return this.db.orm.QueueSnapshot.create({
      guildId,
      currentTrackUrl: data.currentTrackUrl,
      currentPosition: data.currentPosition ?? 0,
      volume: data.volume ?? 65,
      loopMode: data.loopMode ?? 'off',
      tracks: JSON.stringify(data.tracks),
      voiceChannelId: data.voiceChannelId,
      textChannelId: data.textChannelId,
    });
  }

  async getLatestSnapshot(guildId: string): Promise<(QueueSnapshot & { parsedTracks: QueueTrackData[] }) | null> {
    const snapshot = await this.db.orm.QueueSnapshot.where({ guildId })
      .orderBy((s) => s.createdAt.desc())
      .first();

    if (!snapshot) return null;

    return {
      ...snapshot,
      parsedTracks: JSON.parse(snapshot.tracks) as QueueTrackData[],
    };
  }

  async deleteSnapshots(guildId: string): Promise<void> {
    await this.db.orm.QueueSnapshot.where({ guildId }).deleteAll();
  }
}
