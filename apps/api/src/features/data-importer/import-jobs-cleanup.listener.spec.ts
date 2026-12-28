import type { Queue } from 'bullmq';
import { ImportJobsCleanupListener } from './import-jobs-cleanup.listener';
import type { ImportJobData } from './processors/import-data.processor';

describe('ImportJobsCleanupListener', () => {
  const queue = { getRanges: vi.fn(), remove: vi.fn(), getJob: vi.fn() };
  const listener = new ImportJobsCleanupListener(
    queue as unknown as Queue<ImportJobData>,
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
});
