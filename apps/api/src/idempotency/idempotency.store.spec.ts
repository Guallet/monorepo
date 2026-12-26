import type { Repository } from 'typeorm';
import type { IdempotencyKey } from './entities/idempotency-key.entity';
import { IdempotencyStore } from './idempotency.store';

const HELD = { caller: 'caller', key: 'k', claimId: 'claim-1' };

/** The statements themselves run in `test/idempotency.e2e-spec.ts`. */
describe('IdempotencyStore', () => {
  let query: ReturnType<typeof vi.fn>;
  let findOneBy: ReturnType<typeof vi.fn>;
  let store: IdempotencyStore;

  beforeEach(() => {
    query = vi.fn(async () => []);
    findOneBy = vi.fn();
    store = new IdempotencyStore({
      query,
      findOneBy,
    } as unknown as Repository<IdempotencyKey>);
  });

  const row = (overrides: Partial<IdempotencyKey> = {}) => ({
    fingerprint: 'fp',
    status: 'completed',
    responseStatus: 201,
    responseBody: '{"id":"acc-1"}',
    createdAt: new Date(0),
    ...overrides,
  });

  const claim = () => store.claim('user-1', 'caller', 'k', 'fp');

  it('claims a new key', async () => {
    query.mockResolvedValueOnce([{ claim_id: 'claim-1' }]);

    await expect(claim()).resolves.toEqual({ kind: 'claimed', held: HELD });
    expect(findOneBy).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a completed response',
      row(),
      { kind: 'replay', response: { status: 201, body: { id: 'acc-1' } } },
    ],
    [
      'an empty body as undefined',
      row({ responseStatus: 204, responseBody: null }),
      { kind: 'replay', response: { status: 204, body: undefined } },
    ],
    [
      'a different request with the same key',
      row({ fingerprint: 'other' }),
      { kind: 'mismatch' },
    ],
    [
      'a request that is still running',
      row({ status: 'in_progress', responseStatus: null, responseBody: null }),
      { kind: 'in_progress', startedAt: new Date(0) },
    ],
  ])('reports %s', async (_name, stored, expected) => {
    findOneBy.mockResolvedValue(stored);

    await expect(claim()).resolves.toEqual(expected);
    expect(findOneBy).toHaveBeenCalledWith({ caller: 'caller', key: 'k' });
  });

  it('tries again when the row disappeared between the statements', async () => {
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ claim_id: 'claim-1' }]);
    findOneBy.mockResolvedValue(null);

    await expect(claim()).resolves.toEqual({ kind: 'claimed', held: HELD });
    expect(query).toHaveBeenCalledTimes(2);
  });
});
