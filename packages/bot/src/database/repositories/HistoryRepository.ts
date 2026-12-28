import { getDatabase } from '../client.js';
import type { PlayHistory } from '../models.js';

export interface RecordPlayInput {
  guildId: string;
  userId: string;
  title: string;
  artist?: string;
  duration: number;
  url: string;
  platform: string;
  platformId?: string;
}

export class HistoryRepository {
  private get db() {
    return getDatabase();
  }

  async recordPlay(input: RecordPlayInput): Promise<PlayHistory> {
    return this.db.orm.PlayHistory.create(input);
  }

  async markCompleted(id: string): Promise<void> {
    const updated = await this.db.orm.PlayHistory.where({ id }).updateAndCount({ completedAt: new Date() });
    if (updated === 0) throw new Error(`Play history entry ${id} not found`);
  }

  async getHistory(
    guildId: string,
    options: { limit?: number; offset?: number; userId?: string } = {},
  ): Promise<PlayHistory[]> {
    const { limit = 50, offset = 0, userId } = options;
    return this.db.orm.PlayHistory.where({ guildId, ...(userId ? { userId } : {}) })
      .orderBy((h) => h.playedAt.desc())
      .limit(limit)
      .offset(offset)
      .all();
  }

  async getRecentlyPlayed(guildId: string, limit = 10): Promise<PlayHistory[]> {
    return this.db.orm.PlayHistory.where({ guildId })
      .orderBy((h) => h.playedAt.desc())
      .distinct('url')
      .limit(limit)
      .all();
  }

  async getMostPlayed(guildId: string, limit = 10) {
    // The ORM's groupBy can't order by an aggregate, so we use a raw query
    const plan = this.db.raw.sql`
      SELECT url, title, artist, platform, COUNT(*) as play_count
      FROM PlayHistory
      WHERE guildId = ${guildId}
      GROUP BY url
      ORDER BY play_count DESC
      LIMIT ${limit}
    `
      .returnsRow({
        url: { codecId: 'sqlite/text@1', nullable: false },
        title: { codecId: 'sqlite/text@1', nullable: false },
        artist: { codecId: 'sqlite/text@1', nullable: true },
        platform: { codecId: 'sqlite/text@1', nullable: false },
        play_count: { codecId: 'sqlite/integer@1', nullable: false },
      })
      .build();
    return this.db.query(plan).toArray();
  }
}
