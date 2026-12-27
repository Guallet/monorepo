import { ConflictException } from '@nestjs/common';
import { setTimeout as sleep } from 'node:timers/promises';
import type { DataSource, EntityManager } from 'typeorm';

const RETRY_INTERVAL_MS = 100;
const MAX_WAIT_MS = 5_000;

/**
 * Runs `work` while holding a PostgreSQL advisory lock for one owner, so
 * "count, then create" limits hold across concurrent requests and API
 * instances. The lock lives in its own transaction and is released when that
 * ends, whatever happens to `work` or this process.
 *
 * `work` may write through another connection (Better Auth has its own pool):
 * those writes are committed before the lock is released. Use the given
 * `manager` for TypeORM queries, not the data source: taking a second pooled
 * connection while holding one can exhaust the pool.
 *
 * Waiting requests poll rather than block, so they hold no connection either.
 */
export async function withOwnerLock<T>(
  dataSource: DataSource,
  { resource, ownerId }: { resource: string; ownerId: string },
  work: (manager: EntityManager) => Promise<T>,
): Promise<T> {
  const deadline = Date.now() + MAX_WAIT_MS;
  for (;;) {
    const outcome = await dataSource.transaction(async (manager) => {
      const [{ locked }]: { locked: boolean }[] = await manager.query(
        `SELECT pg_try_advisory_xact_lock(hashtextextended($1, 0)) AS "locked"`,
        [`${resource}:${ownerId}`],
      );
      return locked ? { value: await work(manager) } : null;
    });
    if (outcome) {
      return outcome.value;
    }
    if (Date.now() >= deadline) {
      throw new ConflictException(
        'Another request of yours is still being processed. Try again.',
      );
    }
    await sleep(RETRY_INTERVAL_MS);
  }
}
