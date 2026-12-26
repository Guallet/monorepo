import type { DataSource } from 'typeorm';
import { IdempotencyStore } from './idempotency.store';

const HELD = { caller: 'caller', key: 'k', claimId: 'claim-1' };

describe('IdempotencyStore', () => {
  let query: ReturnType<typeof vi.fn>;
  let store: IdempotencyStore;

  beforeEach(() => {
    query = vi.fn();
    store = new IdempotencyStore({ query } as unknown as DataSource);
  });

  const row = (overrides: Record<string, unknown> = {}) => ({
    fingerprint: 'fp',
    status: 'completed',
    response_status: 201,
    response_body: '{"id":"acc-1"}',
    ...overrides,
  });

  it('claims a new key', async () => {
    query.mockResolvedValueOnce([{ claim_id: 'claim-1' }]);

    await expect(store.claim('user-1', 'caller', 'k', 'fp')).resolves.toEqual({
      kind: 'claimed',
      held: HELD,
    });
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('ON CONFLICT ("caller", "key") DO UPDATE');
    expect(params.slice(0, 4)).toEqual(['caller', 'k', 'user-1', 'fp']);
  });

  it('returns a completed response for the same request', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([row()]);

    await expect(store.claim('user-1', 'caller', 'k', 'fp')).resolves.toEqual({
      kind: 'replay',
      response: { status: 201, body: { id: 'acc-1' } },
    });
    expect(query.mock.calls[1][1]).toEqual(['caller', 'k']);
  });

  it('returns an empty body as undefined', async () => {
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        row({ response_status: 204, response_body: null }),
      ]);

    await expect(store.claim('user-1', 'caller', 'k', 'fp')).resolves.toEqual({
      kind: 'replay',
      response: { status: 204, body: undefined },
    });
  });

  it('reports a different request with the same key', async () => {
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row({ fingerprint: 'other' })]);

    await expect(store.claim('user-1', 'caller', 'k', 'fp')).resolves.toEqual({
      kind: 'mismatch',
    });
  });

  it('reports a request that is still running', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([
      row({
        status: 'in_progress',
        response_status: null,
        response_body: null,
      }),
    ]);

    await expect(store.claim('user-1', 'caller', 'k', 'fp')).resolves.toEqual({
      kind: 'in_progress',
    });
  });

  it('tries again when the row disappeared between the statements', async () => {
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ claim_id: 'claim-1' }]);

    await expect(store.claim('user-1', 'caller', 'k', 'fp')).resolves.toEqual({
      kind: 'claimed',
      held: HELD,
    });
    expect(query).toHaveBeenCalledTimes(3);
  });

  it('stores a response as JSON, and an empty body as null', async () => {
    query.mockResolvedValue([]);

    await store.complete(HELD, { status: 201, body: { id: 'a' } });
    await store.complete(HELD, { status: 204, body: undefined });

    expect(query.mock.calls[0][0]).toContain('"claim_id" = $3');
    expect(query.mock.calls[0][1]).toEqual([
      'caller',
      'k',
      'claim-1',
      201,
      '{"id":"a"}',
    ]);
    expect(query.mock.calls[1][1]).toEqual([
      'caller',
      'k',
      'claim-1',
      204,
      null,
    ]);
  });

  it('releases only its own claim, while still in progress', async () => {
    query.mockResolvedValue([]);

    await store.release(HELD);

    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain(`"status" = 'in_progress'`);
    expect(sql).toContain('"claim_id" = $3');
    expect(params).toEqual(['caller', 'k', 'claim-1']);
  });

  it('deletes expired keys', async () => {
    query.mockResolvedValue([[], 3]);

    await store.deleteExpired();

    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('DELETE FROM "api_idempotency_keys"');
    expect(params).toEqual([24]);
  });
});
