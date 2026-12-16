import type { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * Seeds per-item cache entries from a list query's response.
 *
 * Pass the query function's `signal`. Resetting or clearing the cache, for
 * example when the signed-in user changes, aborts it, and the write is then
 * skipped so a response that arrives late cannot put another user's data
 * back into the cache.
 */
export function primeQueryCache<T>(
  queryClient: QueryClient,
  signal: AbortSignal,
  items: readonly T[] | null | undefined,
  getQueryKey: (item: T) => QueryKey,
): void {
  if (signal.aborted) return;

  items?.forEach((item) => {
    queryClient.setQueryData(getQueryKey(item), item);
  });
}
