import { useCallback, useRef, type ReactNode } from 'react';
import { AuthProvider } from '@guallet/auth';
import { useQueryClient } from '@tanstack/react-query';
import { authClient } from './auth';

interface Props {
  children: ReactNode;
}

/**
 * Clears the query cache when the signed-in user changes, so one user's
 * cached data is never shown to the next user in the same tab.
 */
export function WebAuthProvider({ children }: Readonly<Props>) {
  const queryClient = useQueryClient();
  const previousUserId = useRef<string | null>(null);

  const handleUserChange = useCallback(
    (userId: string | null) => {
      if (
        previousUserId.current !== null &&
        previousUserId.current !== userId
      ) {
        queryClient.clear();
      }

      previousUserId.current = userId;
    },
    [queryClient],
  );

  return (
    <AuthProvider authClient={authClient} onUserChange={handleUserChange}>
      {children}
    </AuthProvider>
  );
}
