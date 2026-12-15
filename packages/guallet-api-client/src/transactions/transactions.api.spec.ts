import { afterEach, describe, expect, it, vi } from 'vitest';
import { GualletClientImpl } from '../GualletClient';

describe('transactions API contract', () => {
  afterEach(() => vi.restoreAllMocks());

  it('confirms an inbox item and accepts the empty 204 response', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }));
    const client = new GualletClientImpl({ baseUrl: 'https://api.example' });

    await expect(
      client.transactions.confirmInboxItem('transaction'),
    ).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      'https://api.example/transactions/transaction/confirm',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('rejects when the transaction is not found', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: 'Transaction not found' }), {
        status: 404,
      }),
    );
    const client = new GualletClientImpl({ baseUrl: 'https://api.example' });

    await expect(
      client.transactions.confirmInboxItem('transaction'),
    ).rejects.toThrow();
  });
});
