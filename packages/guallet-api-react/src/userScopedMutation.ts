import {
  useMutation,
  useQueryClient,
  type DefaultError,
  type QueryClient,
  type UseMutationOptions,
  type UseMutationResult,
} from '@tanstack/react-query';

const userCacheScopes = new WeakMap<QueryClient, number>();

function getUserCacheScope(queryClient: QueryClient): number {
  return userCacheScopes.get(queryClient) ?? 0;
}

/**
 * Starts a new user scope for the query client. Call it whenever the signed-in
 * user changes, before clearing or resetting the cache: callbacks of mutations
 * started under the previous user are then skipped, so their responses cannot
 * be written into the next user's cache.
 */
export function startUserCacheScope(queryClient: QueryClient): void {
  userCacheScopes.set(queryClient, getUserCacheScope(queryClient) + 1);
}

/**
 * Remembers the current user scope. The returned function tells whether it is
 * still the same: check it after an `await`, before writing to the cache.
 */
export function rememberUserCacheScope(
  queryClient: QueryClient,
): () => boolean {
  const scope = getUserCacheScope(queryClient);
  return () => getUserCacheScope(queryClient) === scope;
}

export interface UserScopedMutationContext {
  userCacheScope: number;
}

export type UserScopedMutationOptions<
  TData = unknown,
  TError = DefaultError,
  TVariables = void,
> = Omit<
  UseMutationOptions<TData, TError, TVariables, UserScopedMutationContext>,
  'onMutate'
>;

/**
 * Wraps mutation options so their `onSuccess`, `onError` and `onSettled`
 * callbacks run only if the signed-in user has not changed since the mutation
 * started.
 */
export function withUserCacheScope<
  TData = unknown,
  TError = DefaultError,
  TVariables = void,
>(
  queryClient: QueryClient,
  options: UserScopedMutationOptions<TData, TError, TVariables>,
): UseMutationOptions<TData, TError, TVariables, UserScopedMutationContext> {
  const { onSuccess, onError, onSettled } = options;

  const isCurrentScope = (context: UserScopedMutationContext | undefined) =>
    context?.userCacheScope === getUserCacheScope(queryClient);

  return {
    ...options,
    onMutate: () => ({ userCacheScope: getUserCacheScope(queryClient) }),
    onSuccess: (data, variables, context, mutationContext) =>
      isCurrentScope(context)
        ? onSuccess?.(data, variables, context, mutationContext)
        : undefined,
    onError: (error, variables, context, mutationContext) =>
      isCurrentScope(context)
        ? onError?.(error, variables, context, mutationContext)
        : undefined,
    onSettled: (data, error, variables, context, mutationContext) =>
      isCurrentScope(context)
        ? onSettled?.(data, error, variables, context, mutationContext)
        : undefined,
  };
}

/**
 * `useMutation` whose callbacks are skipped once the signed-in user changes.
 * See {@link withUserCacheScope}.
 */
export function useUserScopedMutation<
  TData = unknown,
  TError = DefaultError,
  TVariables = void,
>(
  options: UserScopedMutationOptions<TData, TError, TVariables>,
): UseMutationResult<TData, TError, TVariables, UserScopedMutationContext> {
  const queryClient = useQueryClient();
  return useMutation(withUserCacheScope(queryClient, options));
}
