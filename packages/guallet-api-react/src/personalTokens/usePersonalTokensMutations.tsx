import { useQueryClient } from '@tanstack/react-query';
import { ApiError, CreatePersonalTokenRequest } from '@guallet/api-client';
import { useGualletClient } from '../GualletClientProvider';
import { useUserScopedMutation } from '../userScopedMutation';
import { PERSONAL_TOKENS_QUERY_KEY } from './usePersonalTokens';

export function usePersonalTokensMutations() {
  const queryClient = useQueryClient();
  const gualletClient = useGualletClient();

  const createPersonalTokenMutation = useUserScopedMutation({
    mutationFn: async ({
      request,
    }: {
      request: CreatePersonalTokenRequest;
    }) => {
      return await gualletClient.personalTokens.create(request);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [PERSONAL_TOKENS_QUERY_KEY],
      });
    },
  });

  const revokePersonalTokenMutation = useUserScopedMutation({
    mutationFn: async ({ id }: { id: string }) => {
      try {
        await gualletClient.personalTokens.delete(id);
      } catch (error) {
        // Already gone, for example revoked in another tab.
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [PERSONAL_TOKENS_QUERY_KEY],
      });
    },
  });

  return { createPersonalTokenMutation, revokePersonalTokenMutation };
}
