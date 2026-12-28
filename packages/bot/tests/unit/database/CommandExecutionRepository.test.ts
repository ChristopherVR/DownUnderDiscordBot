import { describe, it, expect } from 'vitest';
import type { CommandExecution } from 'discord-dashboard-shared';
import { CommandExecutionRepository } from '../../../src/database/repositories/CommandExecutionRepository';
import { useTestDatabase } from '../../helpers/database';

describe('CommandExecutionRepository', () => {
  const { exec } = useTestDatabase();
  const repo = new CommandExecutionRepository();

  const execution = (id: string, over: Partial<CommandExecution> = {}): CommandExecution => ({
    id,
    command: 'play',
    arguments: { query: id },
    status: 'success',
    timestamp: 1_700_000_000_000 + Number(id),
    ...over,
  });

  it('should read back what was recorded', async () => {
    const recorded = execution('1', { status: 'error', error: 'boom', result: { ok: false } });
    await repo.record(recorded);
    expect(await repo.getExecution('1')).toEqual(recorded);
    expect(await repo.getExecution('missing')).toBeUndefined();
  });

  it('should filter history, newest first', async () => {
    await repo.record(execution('1'));
    await repo.record(execution('2', { command: 'skip' }));
    await repo.record(execution('3', { status: 'error' }));
    const ids = async (...args: Parameters<typeof repo.getHistory>) =>
      (await repo.getHistory(...args)).map((e) => e.id);

    expect(await ids()).toEqual(['3', '2', '1']);
    expect(await ids({ limit: 2 })).toEqual(['3', '2']);
    expect(await ids({ command: 'play' })).toEqual(['3', '1']);
    expect(await ids({ command: 'play', status: 'success' })).toEqual(['1']);
    expect(await ids({ since: 1_700_000_000_002 })).toEqual(['3', '2']);
  });

  it('should keep only the newest 1000 entries', async () => {
    exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 1001)
      INSERT INTO CommandExecution (id, command, arguments, status, timestamp)
      SELECT i, 'old', '{}', 'success', strftime('%Y-%m-%dT%H:%M:%fZ', 1600000000 + i, 'unixepoch') FROM n`);

    await repo.record(execution('5000'));

    expect((await repo.getStats()).totalExecutions).toBe(1000);
    expect(await repo.getExecution('2')).toBeUndefined();
    expect(await repo.getExecution('3')).toBeDefined();
    expect(await repo.getExecution('5000')).toBeDefined();
  });

  it('should summarize executions and clear them', async () => {
    await repo.record(execution('1'));
    await repo.record(execution('2'));
    await repo.record(execution('3', { command: 'skip', status: 'error' }));

    expect(await repo.getStats()).toEqual({
      totalExecutions: 3,
      successfulExecutions: 2,
      failedExecutions: 1,
      mostUsedCommands: [
        { command: 'play', count: 2 },
        { command: 'skip', count: 1 },
      ],
    });

    await repo.clearHistory();
    expect(await repo.getHistory()).toEqual([]);
  });
});
