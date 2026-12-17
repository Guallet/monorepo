import type {
  TransactionDto,
  TransactionQueryResultDto,
} from '@guallet/api-client';

/** Rows asked for per request; the API accepts at most 1000. */
export const ALL_TRANSACTIONS_PAGE_SIZE = 1000;

/**
 * Loads every page until the API reports no more rows. Rows are keyed by id:
 * a transaction added while pages load shifts the offsets, and the next page
 * then repeats the row at the boundary.
 *
 * Stops with an error, rather than looping, if the API answers with a page
 * other than the one asked for or a page that adds no new rows.
 */
export async function loadAllTransactionPages(
  loadPage: (
    page: number,
    pageSize: number,
  ) => Promise<TransactionQueryResultDto>,
  signal?: AbortSignal,
): Promise<TransactionDto[]> {
  const transactions = new Map<string, TransactionDto>();
  for (let page = 1; ; page++) {
    signal?.throwIfAborted();
    const result = await loadPage(page, ALL_TRANSACTIONS_PAGE_SIZE);
    if (result.meta.page !== page) {
      throw new Error(
        `Asked for transactions page ${page} but received page ${result.meta.page}`,
      );
    }

    const countBefore = transactions.size;
    for (const transaction of result.transactions) {
      transactions.set(transaction.id, transaction);
    }

    if (!result.meta.hasMore || result.transactions.length === 0) {
      return [...transactions.values()];
    }
    if (transactions.size === countBefore) {
      throw new Error(`Transactions page ${page} added no new rows`);
    }
  }
}
