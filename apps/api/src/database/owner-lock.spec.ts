import { ConflictException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { withOwnerLock } from './owner-lock';

describe('withOwnerLock', () => {
  const owner = { resource: 'personal-tokens', ownerId: 'user-1' };
  let query: ReturnType<typeof vi.fn>;
  let dataSource: DataSource;

  beforeEach(() => {
    query = vi.fn(async () => [{ locked: true }]);
    dataSource = {
      transaction: (work: (manager: unknown) => Promise<unknown>) =>
        work({ query }),
    } as unknown as DataSource;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs the work with the lock of that owner and resource', async () => {
    await expect(
      withOwnerLock(dataSource, owner, async () => 'done'),
    ).resolves.toBe('done');
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('pg_try_advisory_xact_lock'),
      ['personal-tokens:user-1'],
    );
  });

  it('waits until the lock is free', async () => {
    query.mockResolvedValueOnce([{ locked: false }]);
    const work = vi.fn(async () => undefined);

    await withOwnerLock(dataSource, owner, work);

    expect(query).toHaveBeenCalledTimes(2);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('gives up with a conflict when the lock stays taken', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    query.mockImplementation(async () => {
      vi.setSystemTime(Date.now() + 6_000);
      return [{ locked: false }];
    });
    const work = vi.fn();

    await expect(withOwnerLock(dataSource, owner, work)).rejects.toThrow(
      ConflictException,
    );
    expect(work).not.toHaveBeenCalled();
  });

  it('passes on a failure of the work', async () => {
    await expect(
      withOwnerLock(dataSource, owner, async () => {
        throw new Error('failed');
      }),
    ).rejects.toThrow('failed');
  });
});
