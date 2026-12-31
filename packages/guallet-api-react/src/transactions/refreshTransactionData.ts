import type { QueryClient } from '@tanstack/react-query';

const TRANSACTIONS_QUERY_KEY = 'transactions';
// Everything the API works out from the transactions.
const TRANSACTION_DATA_QUERY_KEYS = [
  TRANSACTIONS_QUERY_KEY,
  'accounts-transactions',
  'accounts-charts',
  'budgets',
  'reports',
];

/**
 * Refreshes every list and total that depends on transactions. Call it after
 * any change to one. It covers all accounts, as a transaction can move between
 * two of them.
 */
export async function refreshTransactionData(
  queryClient: QueryClient,
  { deletedId }: { deletedId?: string } = {},
): Promise<void> {
  await Promise.all(
    TRANSACTION_DATA_QUERY_KEYS.map((key) =>
      queryClient.invalidateQueries({
        queryKey: [key],
        // The screen of a deleted transaction may still be open, and loading
        // it again can only fail.
        predicate: ({ queryKey }) =>
          deletedId === undefined ||
          queryKey[0] !== TRANSACTIONS_QUERY_KEY ||
          queryKey[1] !== deletedId,
      }),
    ),
  );
}
