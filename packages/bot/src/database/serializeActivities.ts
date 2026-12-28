import type { SqlMiddleware } from '@prisma/orm-sqlite/family-runtime';

/**
 * Runs one top-level database call at a time, in the order they were made.
 *
 * The SQLite driver opens a second connection for each transaction. If another
 * call writes on the main connection while that transaction is open, SQLite
 * waits for the lock synchronously: the whole process (audio included) freezes
 * for the 5s busy timeout, and then the call fails with "database is locked".
 *
 * Calls made through a transaction's own `tx` belong to it and don't queue. A
 * call through `getDatabase()` inside a transaction callback, or inside a
 * `for await` over another query, would wait for itself forever: use `tx`, and
 * await queries into arrays.
 */
export function serializeActivities(): SqlMiddleware {
  let last: Promise<void> = Promise.resolve();
  const finish = new Map<string, () => void>();

  return {
    name: 'serialize-activities',
    async activityStarted(activity, ctx) {
      if (ctx.parent) return;
      const previous = last;
      last = new Promise((resolve) => finish.set(activity.id, resolve));
      await previous;
    },
    async activityFinalized(activity) {
      finish.get(activity.id)?.();
      finish.delete(activity.id);
    },
  };
}
