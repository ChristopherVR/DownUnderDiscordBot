import { describe, it, expect } from 'vitest';
import { GuildRepository } from '../../../src/database/repositories/GuildRepository';
import { useTestDatabase } from '../../helpers/database';

describe('GuildRepository', () => {
  useTestDatabase();
  const repo = new GuildRepository();

  describe('findOrCreate', () => {
    it('should create a guild with the schema defaults', async () => {
      const guild = await repo.findOrCreate('guild-1', 'Test Guild');

      expect(guild).toEqual({
        id: 'guild-1',
        name: 'Test Guild',
        preferredLanguage: 'en',
        defaultVolume: 65,
        leaveOnEmpty: true,
        leaveOnEmptyCooldown: 300000,
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
      });
    });

    it('should update only the name if guild already exists', async () => {
      await repo.findOrCreate('guild-1', 'Old Name');
      await repo.updateSettings('guild-1', { defaultVolume: 80 });

      const guild = await repo.findOrCreate('guild-1', 'New Name');

      expect(guild).toMatchObject({ name: 'New Name', defaultVolume: 80 });
    });
  });

  describe('findById', () => {
    it('should return a guild when found', async () => {
      const created = await repo.findOrCreate('guild-1', 'Test Guild');
      expect(await repo.findById('guild-1')).toEqual(created);
    });

    it('should return null when guild does not exist', async () => {
      expect(await repo.findById('missing')).toBeNull();
    });
  });

  describe('updateSettings', () => {
    it.each([
      { defaultVolume: 0 },
      { preferredLanguage: 'fr' },
      { leaveOnEmpty: false, leaveOnEmptyCooldown: 60000 },
      { defaultVolume: 100, preferredLanguage: 'de', leaveOnEmpty: false, leaveOnEmptyCooldown: 0 },
    ])('should change %o and nothing else', async (settings) => {
      const before = await repo.findOrCreate('guild-1', 'Test Guild');

      const updated = await repo.updateSettings('guild-1', settings);

      expect(updated).toEqual({ ...before, ...settings, updatedAt: expect.any(Date) });
      expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(before.updatedAt.getTime());
      expect(await repo.findById('guild-1')).toEqual(updated);
    });

    it('should reject when guild does not exist', async () => {
      await expect(repo.updateSettings('missing', { defaultVolume: 1 })).rejects.toThrow('not found');
    });
  });
});
