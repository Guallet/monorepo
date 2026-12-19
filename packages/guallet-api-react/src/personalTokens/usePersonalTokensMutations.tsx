import { useQueryClient } from '@tanstack/react-query';
import { CreatePersonalTokenRequest } from '@guallet/api-client';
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
      await gualletClient.personalTokens.delete(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [PERSONAL_TOKENS_QUERY_KEY],
      });
    },
  });

  return { createPersonalTokenMutation, revokePersonalTokenMutation };
}
