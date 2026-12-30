import { UnauthorizedException } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { UserPrincipal } from '../src/auth/user-principal';
import { DataImporterController } from '../src/features/data-importer/data-importer.controller';
import { ImportJobsCleanupListener } from '../src/features/data-importer/import-jobs-cleanup.listener';
import {
  IMPORT_DATA_JOB,
  type ImportJobData,
} from '../src/features/data-importer/processors/import-data.processor';
import type { UsersService } from '../src/features/users/users.service';

const signal = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

/** Needs Redis (`REDIS_*` variables). */
describe('Import file cleanup on Redis', () => {
  const connection = {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD || undefined,
  };
  const userId = 'deleted-user';
  const otherUserId = 'other-user';
  const dto = { format: 'ofe', ofeContent: 'uploaded file' } as const;
  const retention = { removeOnComplete: 100, removeOnFail: 50 };
  let queue: Queue<ImportJobData>;
  let cleanup: ImportJobsCleanupListener;
  const usersService = {
    findExistingIds: async () => new Set([otherUserId]),
    findUserData: vi.fn().mockResolvedValue(null),
  };

  const add = (owner: string, jobId?: string) =>
    queue.add(IMPORT_DATA_JOB, { userId: owner, dto }, { ...retention, jobId });
  const storedData = async () => (await queue.getJobs()).map((job) => job.data);

  beforeEach(() => {
    // A queue of its own, so no running API picks up or loses these jobs.
    queue = new Queue(`import-data-test-${randomUUID()}`, { connection });
    cleanup = new ImportJobsCleanupListener(
      queue,
      usersService as unknown as UsersService,
    );
  });

  afterEach(async () => {
    await queue.obliterate({ force: true });
    await queue.close();
  });

  it.each([
    ['on deletion', () => cleanup.handleUserDeleted({ userId })],
    ['in the hourly cleanup', () => cleanup.removeOrphanedJobs()],
  ])('removes every job of a deleted user %s', async (_, removeJobs) => {
    await add(userId);
    await add(otherUserId);
    for (const owner of [userId, otherUserId]) {
      for (let i = 0; i < 3; i++) await add(owner, `${owner}_${randomUUID()}`);
    }

    await removeJobs();

    expect(await storedData()).toEqual(
      Array.from({ length: 4 }, () => ({ userId: otherUserId, dto })),
    );
  });

  it.each([`${userId}_running`, undefined])(
    'clears the file of a running job (id %s)',
    async (jobId) => {
      const gate = signal();
      const started = signal();
      const worker = new Worker(
        queue.name,
        async () => {
          started.resolve();
          await gate.promise;
          throw new Error('The user is gone');
        },
        { connection },
      );
      const failed = new Promise((resolve) => worker.on('failed', resolve));
      await add(userId, jobId);
      await started.promise;

      await cleanup.handleUserDeleted({ userId });
      gate.resolve();
      await failed;
      await worker.close();

      expect(await queue.getFailedCount()).toBe(1);
      expect(await storedData()).toEqual([{ userId, dto: { format: 'ofe' } }]);
    },
  );

  it('keeps no file of an upload queued after the cleanup', async () => {
    const reached = signal();
    const release = signal();
    const enqueue = queue.add.bind(queue);
    vi.spyOn(queue, 'add').mockImplementation(async (...args) => {
      reached.resolve();
      await release.promise;
      return enqueue(...args);
    });
    const controller = new DataImporterController(
      queue,
      usersService as unknown as UsersService,
      cleanup,
    );

    const upload = controller.importData(
      new UserPrincipal(userId, 'deleted@example.test', []),
      { ...dto },
    );
    await reached.promise;
    await cleanup.handleUserDeleted({ userId });
    release.resolve();

    await expect(upload).rejects.toThrow(UnauthorizedException);
    expect(usersService.findUserData).toHaveBeenCalledExactlyOnceWith(userId);
    expect(await storedData()).toEqual([]);
  });
});
