import type { TransactionDto } from '@guallet/api-client';
import { describe, expect, it, vi } from 'vitest';
import { loadAllTransactionPages } from './loadAllTransactionPages';

function row(id: string): TransactionDto {
  return {
    id,
    accountId: 'account',
    amount: 1,
    currency: 'GBP',
    date: '2026-01-01T00:00:00.000Z',
    description: id,
    notes: null,
    categoryId: null,
  };
}

function page(ids: string[], pageNumber: number, hasMore: boolean) {
  return {
    meta: { total: 0, page: pageNumber, pageSize: 1000, hasMore },
    transactions: ids.map(row),
  };
}

describe('loadAllTransactionPages', () => {
  it('loads pages until there are no more and drops repeated rows', async () => {
    const loadPage = vi
      .fn()
      .mockResolvedValueOnce(page(['a', 'b'], 1, true))
      .mockResolvedValueOnce(page(['b', 'c'], 2, false));

    const rows = await loadAllTransactionPages(loadPage);

    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(loadPage).toHaveBeenNthCalledWith(1, 1, 1000);
    expect(loadPage).toHaveBeenNthCalledWith(2, 2, 1000);
  });

  it('stops when the server answers with a different page', async () => {
    const loadPage = vi.fn().mockResolvedValue(page(['a'], 1, true));

    await expect(loadAllTransactionPages(loadPage)).rejects.toThrow(
      'Asked for transactions page 2 but received page 1',
    );
    expect(loadPage).toHaveBeenCalledTimes(2);
  });

  it('stops when a page adds no new rows', async () => {
    const loadPage = vi.fn((n: number) =>
      Promise.resolve(page(['a'], n, true)),
    );

    await expect(loadAllTransactionPages(loadPage)).rejects.toThrow(
      'Transactions page 2 added no new rows',
    );
  });

  it('stops when the request is cancelled', async () => {
    const controller = new AbortController();
    const loadPage = vi.fn((n: number) => {
      controller.abort();
      return Promise.resolve(page([`row-${n}`], n, true));
    });

    await expect(
      loadAllTransactionPages(loadPage, controller.signal),
    ).rejects.toThrow();
    expect(loadPage).toHaveBeenCalledTimes(1);
  });
});
