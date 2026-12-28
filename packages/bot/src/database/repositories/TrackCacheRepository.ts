import { getDatabase } from '../client.js';
import type { TrackCache } from '../models.js';

export interface CacheTrackInput {
  platform: string;
  platformId: string;
  title: string;
  artist?: string;
  duration: number;
  url: string;
  thumbnail?: string;
  metadata?: Record<string, unknown>;
}

export class TrackCacheRepository {
  private get db() {
    return getDatabase();
  }

  async get(platform: string, platformId: string): Promise<TrackCache | null> {
    const cached = await this.db.orm.TrackCache.first({ platform, platformId });

    if (cached) {
      // Update lastUsed
      await this.db.orm.TrackCache.where({ id: cached.id }).updateAll({ lastUsed: new Date() });
    }

    return cached;
  }

  async set(input: CacheTrackInput): Promise<TrackCache> {
    return this.db.orm.TrackCache.upsert({
      conflictOn: ['platform', 'platformId'],
      create: {
        ...input,
        metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      },
      update: {
        title: input.title,
        artist: input.artist,
        duration: input.duration,
        url: input.url,
        thumbnail: input.thumbnail,
        metadata: input.metadata ? JSON.stringify(input.metadata) : null,
        lastUsed: new Date(),
      },
    });
  }

  async cleanup(maxAgeDays = 30): Promise<number> {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - maxAgeDays);

    return this.db.orm.TrackCache.where((t) => t.lastUsed.lt(cutoff)).deleteAndCount();
  }
}
