import { useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from '../GualletClientProvider';
import { useUserScopedMutation } from '../userScopedMutation';
import { CONNECTED_APPS_QUERY_KEY } from './useConnectedApps';

export function useConnectedAppsMutations() {
  const queryClient = useQueryClient();
  const gualletClient = useGualletClient();

  const revokeConnectedAppMutation = useUserScopedMutation({
    mutationFn: async ({ clientId }: { clientId: string }) => {
      await gualletClient.connectedApps.revoke(clientId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [CONNECTED_APPS_QUERY_KEY],
      });
    },
  });

  return { revokeConnectedAppMutation };
}
