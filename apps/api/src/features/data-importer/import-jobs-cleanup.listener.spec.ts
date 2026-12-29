import type { Queue } from 'bullmq';
import { ImportJobsCleanupListener } from './import-jobs-cleanup.listener';
import type { UsersService } from '../users/users.service';
import type { ImportJobData } from './processors/import-data.processor';

describe('ImportJobsCleanupListener', () => {
  const queue = { getRanges: vi.fn(), remove: vi.fn(), getJob: vi.fn() };
  const usersService = { findExistingIds: vi.fn() };
  const listener = new ImportJobsCleanupListener(
    queue as unknown as Queue<ImportJobData>,
    usersService as unknown as UsersService,
  );

  beforeEach(() => vi.resetAllMocks());

  it('removes the jobs of that user only, in every state', async () => {
    queue.getRanges.mockResolvedValue(['user-1_a', 'user-10_b', 'user-1_c']);
    queue.remove.mockResolvedValue(1);

    await listener.handleUserDeleted({ userId: 'user-1' });

    expect(queue.getRanges).toHaveBeenCalledExactlyOnceWith(
      ['waiting', 'prioritized', 'delayed', 'active', 'completed', 'failed'],
      0,
      -1,
    );
    expect(queue.remove.mock.calls).toEqual([['user-1_a'], ['user-1_c']]);
    expect(queue.getJob).not.toHaveBeenCalled();
  });

  it('checks the owner of jobs with a numeric id', async () => {
    queue.getRanges.mockResolvedValue(['7', '8', '9']);
    queue.getJob
      .mockResolvedValueOnce({ data: { userId: 'user-2' } })
      .mockResolvedValueOnce({ data: { userId: 'user-1' } })
      .mockResolvedValueOnce(undefined);
    queue.remove.mockResolvedValue(1);

    await listener.handleUserDeleted({ userId: 'user-1' });

    expect(queue.remove).toHaveBeenCalledExactlyOnceWith('8');
  });

  it('clears the file of a running job, which cannot be removed', async () => {
    const updateData = vi.fn();
    queue.getRanges.mockResolvedValue(['user-1_a']);
    queue.remove.mockResolvedValue(0);
    queue.getJob.mockResolvedValue({
      data: { userId: 'user-1', dto: { format: 'ofe', ofeContent: 'file' } },
      updateData,
    });

    await listener.handleUserDeleted({ userId: 'user-1' });

    expect(updateData).toHaveBeenCalledExactlyOnceWith({
      userId: 'user-1',
      dto: { format: 'ofe' },
    });
  });

  it('does not fail the deletion when Redis is down', async () => {
    queue.getRanges.mockRejectedValue(new Error('Redis is down'));

    await expect(
      listener.handleUserDeleted({ userId: 'user-1' }),
    ).resolves.toBeUndefined();
  });

  it('retries later for users that no longer exist, and only for them', async () => {
    queue.getRanges.mockResolvedValue(['user_1_a', 'user-2_b', '7', '8']);
    queue.getJob
      .mockResolvedValueOnce({ data: { userId: 'user-3' } })
      .mockResolvedValueOnce(undefined);
    queue.remove.mockResolvedValue(1);
    usersService.findExistingIds.mockResolvedValue(new Set(['user-2']));

    await listener.removeOrphanedJobs();

    expect(usersService.findExistingIds).toHaveBeenCalledExactlyOnceWith([
      'user_1',
      'user-2',
      'user-3',
    ]);
    expect(queue.remove.mock.calls).toEqual([['user_1_a'], ['7']]);
  });

  it('removes nothing when the users cannot be read', async () => {
    queue.getRanges.mockResolvedValue(['user-1_a']);
    usersService.findExistingIds.mockRejectedValue(new Error('database down'));

    await expect(listener.removeOrphanedJobs()).resolves.toBeUndefined();

    expect(queue.remove).not.toHaveBeenCalled();
  });
});
