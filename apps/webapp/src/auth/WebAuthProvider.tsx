import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { AuthProvider, useAuth } from '@guallet/auth';
import { useQueryClient } from '@tanstack/react-query';
import { startUserCacheScope } from '@guallet/api-react';
import { authClient } from './auth';
import { getQueryCacheUserChange } from './queryCacheUserChange';

interface Props {
  children: ReactNode;
}

/**
 * Keeps one user's cached data from being shown to the next user in the same
 * tab by clearing or resetting the query cache when the signed-in user changes.
 */
export function WebAuthProvider({ children }: Readonly<Props>) {
  return (
    <AuthProvider authClient={authClient}>
      <QueryCacheUserScope>{children}</QueryCacheUserScope>
    </AuthProvider>
  );
}

function QueryCacheUserScope({ children }: Readonly<Props>) {
  const queryClient = useQueryClient();
  const { userId } = useAuth();
  const previousUserId = useRef<string | null>(null);

  // A layout effect runs before the browser paints, so the previous user's
  // data is never shown under the new user's session.
  useLayoutEffect(() => {
    const change = getQueryCacheUserChange(previousUserId.current, userId);
    previousUserId.current = userId;

    if (change !== 'none') {
      // Mutations still in flight for the previous user must not write their
      // responses into the next user's cache.
      startUserCacheScope(queryClient);
    }
    if (change === 'clear') {
      queryClient.clear();
    } else if (change === 'reset') {
      queryClient.getMutationCache().clear();
      void queryClient.resetQueries();
    }
  }, [queryClient, userId]);

  return children;
}
