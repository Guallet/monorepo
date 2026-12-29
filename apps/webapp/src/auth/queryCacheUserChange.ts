/**
 * What to do with the query cache when the signed-in user id changes.
 *
 * - `none`: nothing cached belongs to another user.
 * - `clear`: the user signed out; drop everything. The protected screens
 *   unmount on the redirect to login, so nothing needs to refetch.
 * - `reset`: one user replaced another without a sign-out in between; drop
 *   the old data and refetch the screens still on display.
 */
export type QueryCacheUserChange = 'none' | 'clear' | 'reset';

export function getQueryCacheUserChange(
  previousUserId: string | null,
  userId: string | null,
): QueryCacheUserChange {
  if (previousUserId === null || previousUserId === userId) return 'none';
  return userId === null ? 'clear' : 'reset';
}
