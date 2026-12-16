import { describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { startUserCacheScope, withUserCacheScope } from '@guallet/api-react';

async function runMutation(
  queryClient: QueryClient,
  beforeResolve: () => void,
): Promise<void> {
  let resolve: ((value: string) => void) | undefined;
  const mutation = queryClient.getMutationCache().build(
    queryClient,
    withUserCacheScope<string, Error, void>(queryClient, {
      mutationFn: () =>
        new Promise<string>((r) => {
          resolve = r;
        }),
      onSuccess: (data) => {
        queryClient.setQueryData(['transactions', 'tx-1'], data);
      },
    }),
  );
  const result = mutation.execute();
  // Wait until onMutate has run and the request is in flight.
  await vi.waitFor(() => expect(resolve).toBeDefined());

  beforeResolve();
  resolve?.("user A's transaction");
  await result;
}

describe('withUserCacheScope', () => {
  it('runs callbacks when the user is unchanged', async () => {
    const queryClient = new QueryClient();

    await runMutation(queryClient, () => {});

    expect(queryClient.getQueryData(['transactions', 'tx-1'])).toBe(
      "user A's transaction",
    );
  });

  it('skips callbacks of a mutation started by the previous user', async () => {
    const queryClient = new QueryClient();

    await runMutation(queryClient, () => {
      startUserCacheScope(queryClient);
      queryClient.getMutationCache().clear();
      void queryClient.resetQueries();
    });

    expect(queryClient.getQueryData(['transactions', 'tx-1'])).toBeUndefined();
  });
});
