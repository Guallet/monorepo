import { useTransactionsWithFilter } from '@guallet/api-react';
import type { Period } from '../models/period';

const MAX_TRANSACTIONS = 1000;

/** The transactions behind the charts. All of them share one request. */
export function usePeriodTransactions({ startDate, endDate }: Period) {
  const query = useTransactionsWithFilter({
    page: 1,
    pageSize: MAX_TRANSACTIONS,
    startDate,
    endDate,
  });
  const total = query.metadata?.total ?? 0;
  let note: string | undefined;
  if (total > query.transactions.length) {
    note = `Only counts the latest ${query.transactions.length} of ${total} transactions.`;
  }
  return { ...query, note };
}
