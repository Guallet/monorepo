import type { QueryClient } from '@tanstack/react-query';
import { PROPERTIES_QUERY_KEY } from '../properties/propertyCache';
import { refreshTransactionData } from '../transactions/refreshTransactionData';

/**
 * Refreshes everything an account's balance counts towards. A changed balance
 * can also be recorded as a transaction, which moves charts, budgets and
 * reports. Resolves once the accounts and properties are up to date.
 */
export async function refreshAfterAccountChange(
  queryClient: QueryClient,
): Promise<void> {
  void refreshTransactionData(queryClient);
  void queryClient.invalidateQueries({ queryKey: ['savingGoals'] });
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['accounts'] }),
    // A mortgage's balance changes the equity of its property.
    queryClient.invalidateQueries({ queryKey: [PROPERTIES_QUERY_KEY] }),
  ]);
}
