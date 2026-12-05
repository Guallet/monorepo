import { useUserScopedMutation } from '../userScopedMutation';
import { ObConnectionRequest } from '@guallet/api-client';
import { useGualletClient } from './../GualletClientProvider';
import { useQueryClient } from '@tanstack/react-query';

const CONNECTIONS_QUERY_KEY = 'connections';

export function useConnectionMutations() {
  const queryClient = useQueryClient();
  const gualletClient = useGualletClient();

  const createConnectionMutation = useUserScopedMutation({
    mutationFn: async ({ request }: { request: ObConnectionRequest }) => {
      return await gualletClient.connections.createOpenBankingConnection(
        request,
      );
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({
        queryKey: [CONNECTIONS_QUERY_KEY],
      });
    },
    onError: async (error) => {
      console.error(error);
    },
  });

  const linkObAccountsMutation = useUserScopedMutation({
    mutationFn: async ({ accountIds }: { accountIds: string[] }) => {
      return await gualletClient.connections.linkObAccounts(accountIds);
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({
        queryKey: [CONNECTIONS_QUERY_KEY],
      });
    },
    onError: async (error) => {
      console.error(error);
    },
  });

  return {
    createConnectionMutation,
    linkObAccountsMutation,
  };
}
