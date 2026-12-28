import { getDatabase } from '../client.js';
import type { Guild } from '../models.js';

export class GuildRepository {
  private get db() {
    return getDatabase();
  }

  async findOrCreate(guildId: string, name: string): Promise<Guild> {
    return this.db.orm.Guild.upsert({
      create: { id: guildId, name },
      update: { name },
    });
  }

  async findById(guildId: string): Promise<Guild | null> {
    return this.db.orm.Guild.first({ id: guildId });
  }

  async updateSettings(
    guildId: string,
    settings: {
      defaultVolume?: number;
      preferredLanguage?: string;
      leaveOnEmpty?: boolean;
      leaveOnEmptyCooldown?: number;
    },
  ): Promise<Guild> {
    const guild = await this.db.orm.Guild.where({ id: guildId }).updateFirst(settings);
    if (!guild) throw new Error(`Guild ${guildId} not found`);
    return guild;
  }
}
