import type { PropertyDto } from '@guallet/api-client';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { rememberUserCacheScope } from '../userScopedMutation';

export const PROPERTIES_QUERY_KEY = 'properties';

/**
 * Stops requests that started before a change, so they can't put the old
 * property back: its own, and the list, which also fills the property's cache.
 */
async function cancelOlderReads(
  queryClient: QueryClient,
  id: string,
): Promise<void> {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: [PROPERTIES_QUERY_KEY, id] }),
    queryClient.cancelQueries({
      queryKey: [PROPERTIES_QUERY_KEY],
      exact: true,
    }),
  ]);
}

/**
 * Changes the cache of one property, and refreshes it and the list. Does nothing if
 * the signed-in user changes meanwhile: the cache is then another user's.
 */
async function changeCache(
  queryClient: QueryClient,
  id: string,
  change: (queryKey: QueryKey) => void,
): Promise<void> {
  const isSameUser = rememberUserCacheScope(queryClient);
  await cancelOlderReads(queryClient, id);
  if (!isSameUser()) return;
  change([PROPERTIES_QUERY_KEY, id]);
  // The property too: when two changes overlap, the older one can answer last.
  // A deleted property is no longer in the cache, so it is not read again.
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: [PROPERTIES_QUERY_KEY, id] }),
    queryClient.invalidateQueries({
      queryKey: [PROPERTIES_QUERY_KEY],
      exact: true,
    }),
  ]);
}

/** Caches a property as the API saved it, and refreshes it and the list. */
export async function cacheSavedProperty(
  queryClient: QueryClient,
  property: PropertyDto,
): Promise<void> {
  await changeCache(queryClient, property.id, (queryKey) =>
    queryClient.setQueryData(queryKey, property),
  );
}

/** Drops a deleted property from the cache, and refreshes the list. */
export async function forgetDeletedProperty(
  queryClient: QueryClient,
  id: string,
): Promise<void> {
  await changeCache(queryClient, id, (queryKey) =>
    queryClient.removeQueries({ queryKey }),
  );
}
