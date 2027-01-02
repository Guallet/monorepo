import { useQueryClient } from '@guallet/api-react';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

/**
 * Loads stale data again when the user comes back to the screen. A tab stays
 * mounted, so its queries don't notice it by themselves.
 */
export function useRefreshOnReturn(): void {
  const queryClient = useQueryClient();
  const isFirstFocus = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      void queryClient.refetchQueries(
        { stale: true, type: 'active' },
        { cancelRefetch: false },
      );
    }, [queryClient]),
  );
}
