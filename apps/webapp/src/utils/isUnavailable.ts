type QueryState = { isError: boolean; isPending: boolean; isLoading: boolean };

/**
 * Whether a query has nothing to rely on: it failed, or it was never sent
 * because the browser is offline. Without this check, its missing data looks
 * like an empty list.
 */
export function isUnavailable({ isError, isPending, isLoading }: QueryState) {
  return isError || (isPending && !isLoading);
}
