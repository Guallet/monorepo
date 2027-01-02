import { onlineManager, type QueryClient } from '@tanstack/react-query';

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
 *
 * It doesn't wait for a connection that is lost meanwhile. The change is saved,
 * and the queries load again by themselves when the connection is back.
 */
export async function refreshTransactionData(
  queryClient: QueryClient,
  { deletedId }: { deletedId?: string } = {},
): Promise<void> {
  const refreshed = Promise.all(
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

  if (!onlineManager.isOnline()) return;
  let stopListening = () => {};
  const disconnected = new Promise<void>((resolve) => {
    stopListening = onlineManager.subscribe((isOnline) => {
      if (!isOnline) resolve();
    });
  });
  try {
    await Promise.race([refreshed, disconnected]);
  } finally {
    stopListening();
  }
}
