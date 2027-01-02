import type { DataSource } from 'typeorm';

/**
 * Starts `run` while another transaction holds the lock that deleting the user
 * takes first, and checks that it waits without holding the account: deleting
 * the user locks the accounts next, so that would be a deadlock.
 */
export async function whileUserIsLocked(
  dataSource: DataSource,
  userId: string,
  { accountId, run }: { accountId: string; run: () => Promise<unknown> },
): Promise<void> {
  const deletion = dataSource.createQueryRunner();
  await deletion.startTransaction();
  let result: Promise<unknown> | undefined;
  try {
    const [{ pid }]: { pid: number }[] = await deletion.query(
      'SELECT pg_backend_pid() AS "pid"',
    );
    await deletion.query('SELECT 1 FROM "users" WHERE "id" = $1 FOR UPDATE', [
      userId,
    ]);
    result = run();
    await vi.waitFor(
      async () => {
        const waiting: unknown[] = await dataSource.query(
          `SELECT 1 FROM "pg_stat_activity"
           WHERE $1 = ANY(pg_blocking_pids("pid"))`,
          [pid],
        );
        expect(waiting).toHaveLength(1);
      },
      { timeout: 3_000 },
    );
    await deletion.query(
      'SELECT 1 FROM "accounts" WHERE "id" = $1 FOR UPDATE NOWAIT',
      [accountId],
    );
  } finally {
    await deletion.rollbackTransaction();
    await deletion.release();
    await result;
  }
}
