import type { PropertyDto } from '@guallet/api-client';
import type { QueryClient } from '@tanstack/react-query';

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

async function refreshList(queryClient: QueryClient): Promise<void> {
  await queryClient.invalidateQueries({
    queryKey: [PROPERTIES_QUERY_KEY],
    exact: true,
  });
}

/** Caches a property as the API saved it, and refreshes the list. */
export async function cacheSavedProperty(
  queryClient: QueryClient,
  property: PropertyDto,
): Promise<void> {
  await cancelOlderReads(queryClient, property.id);
  queryClient.setQueryData([PROPERTIES_QUERY_KEY, property.id], property);
  await refreshList(queryClient);
}

/** Drops a deleted property from the cache, and refreshes the list. */
export async function forgetDeletedProperty(
  queryClient: QueryClient,
  id: string,
): Promise<void> {
  await cancelOlderReads(queryClient, id);
  queryClient.removeQueries({ queryKey: [PROPERTIES_QUERY_KEY, id] });
  await refreshList(queryClient);
}
