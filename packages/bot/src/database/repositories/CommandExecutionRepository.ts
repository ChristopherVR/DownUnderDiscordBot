import { all } from '@prisma/orm-sqlite/orm-client';
import { getDatabase } from '../client.js';
import type { CommandExecution } from 'discord-dashboard-shared';

const MAX_HISTORY_SIZE = 1000;

export interface CommandHistoryFilters {
  limit?: number;
  command?: string;
  status?: CommandExecution['status'];
  since?: number;
}

export interface CommandStats {
  totalExecutions: number;
  successfulExecutions: number;
  failedExecutions: number;
  mostUsedCommands: Array<{ command: string; count: number }>;
}

function toCommandExecution(row: {
  id: string;
  command: string;
  arguments: string;
  status: string;
  error: string | null;
  result: string | null;
  timestamp: Date;
}): CommandExecution {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(row.arguments) as Record<string, unknown>;
  } catch {
    /* malformed - fall back to empty args rather than throwing on read */
  }

  let result: unknown;
  if (row.result !== null) {
    try {
      result = JSON.parse(row.result);
    } catch {
      result = row.result;
    }
  }

  return {
    id: row.id,
    command: row.command,
    arguments: args,
    status: row.status as CommandExecution['status'],
    error: row.error ?? undefined,
    result,
    timestamp: row.timestamp.getTime(),
  };
}

export class CommandExecutionRepository {
  private get db() {
    return getDatabase();
  }

  async record(execution: CommandExecution): Promise<void> {
    await this.db.orm.CommandExecution.create({
      id: execution.id,
      command: execution.command,
      arguments: JSON.stringify(execution.arguments),
      status: execution.status,
      error: execution.error,
      result: execution.result !== undefined ? JSON.stringify(execution.result) : null,
      timestamp: new Date(execution.timestamp),
    });

    // Keep the table bounded - this mirrors the previous in-memory cap so
    // command history can't grow forever, while now surviving restarts.
    const total = await this.count();
    if (total > MAX_HISTORY_SIZE) {
      const excess = total - MAX_HISTORY_SIZE;
      const oldest = await this.db.orm.CommandExecution.select('id')
        .orderBy((e) => e.timestamp.asc())
        .limit(excess)
        .all();
      await this.db.orm.CommandExecution.where((e) => e.id.in(oldest.map((o) => o.id))).deleteAll();
    }
  }

  async getHistory(filters: CommandHistoryFilters = {}): Promise<CommandExecution[]> {
    const { command, status, since, limit } = filters;
    const rows = await this.db.orm.CommandExecution.where({
      ...(command ? { command } : {}),
      ...(status ? { status } : {}),
    })
      .with((q) => !!since && q.where((e) => e.timestamp.gte(new Date(since))))
      .with((q) => !!limit && q.limit(limit))
      .orderBy((e) => e.timestamp.desc())
      .all();
    return rows.map(toCommandExecution);
  }

  async getExecution(executionId: string): Promise<CommandExecution | undefined> {
    const row = await this.db.orm.CommandExecution.first({ id: executionId });
    return row ? toCommandExecution(row) : undefined;
  }

  async clearHistory(): Promise<void> {
    await this.db.orm.CommandExecution.where(all()).deleteAll();
  }

  private async count(filter: { status?: CommandExecution['status'] } = {}): Promise<number> {
    const { total } = await this.db.orm.CommandExecution.where(filter).aggregate((a) => ({ total: a.count() }));
    return total;
  }

  async getStats(): Promise<CommandStats> {
    const [totalExecutions, successfulExecutions, failedExecutions, mostUsedRaw] = await Promise.all([
      this.count(),
      this.count({ status: 'success' }),
      this.count({ status: 'error' }),
      // The ORM's groupBy can't order by an aggregate
      // (see HistoryRepository.getMostPlayed) - raw query instead.
      this.db.query(
        this.db.raw.sql`
        SELECT command, COUNT(*) as count
        FROM CommandExecution
        GROUP BY command
        ORDER BY count DESC
        LIMIT 10
      `
          .returnsRow({
            command: { codecId: 'sqlite/text@1', nullable: false },
            count: { codecId: 'sqlite/integer@1', nullable: false },
          })
          .build(),
      ),
    ]);

    return {
      totalExecutions,
      successfulExecutions,
      failedExecutions,
      mostUsedCommands: mostUsedRaw,
    };
  }
}
