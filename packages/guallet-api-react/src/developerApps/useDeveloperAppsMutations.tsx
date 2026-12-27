import { useQueryClient } from '@tanstack/react-query';
import {
  CreateDeveloperAppRequest,
  UpdateDeveloperAppRequest,
} from '@guallet/api-client';
import { useGualletClient } from '../GualletClientProvider';
import { useUserScopedMutation } from '../userScopedMutation';
import { CONNECTED_APPS_QUERY_KEY } from '../connectedApps/useConnectedApps';
import { DEVELOPER_APPS_QUERY_KEY } from './useDeveloperApps';

export function useDeveloperAppsMutations() {
  const queryClient = useQueryClient();
  const gualletClient = useGualletClient();

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: [DEVELOPER_APPS_QUERY_KEY],
    });
  };

  const createDeveloperAppMutation = useUserScopedMutation({
    mutationFn: async ({ request }: { request: CreateDeveloperAppRequest }) => {
      return await gualletClient.developerApps.create(request);
    },
    onSuccess: invalidate,
  });

  const updateDeveloperAppMutation = useUserScopedMutation({
    mutationFn: async ({
      clientId,
      request,
    }: {
      clientId: string;
      request: UpdateDeveloperAppRequest;
    }) => {
      return await gualletClient.developerApps.update(clientId, request);
    },
    onSuccess: invalidate,
  });

  const rotateDeveloperAppSecretMutation = useUserScopedMutation({
    mutationFn: async ({ clientId }: { clientId: string }) => {
      return await gualletClient.developerApps.rotateSecret(clientId);
    },
    onSuccess: invalidate,
  });

  const deleteDeveloperAppMutation = useUserScopedMutation({
    mutationFn: async ({ clientId }: { clientId: string }) => {
      await gualletClient.developerApps.delete(clientId);
    },
    onSuccess: () => {
      invalidate();
      // Deleting an app the user also connected removes that connection.
      void queryClient.invalidateQueries({
        queryKey: [CONNECTED_APPS_QUERY_KEY],
      });
    },
  });

  return {
    createDeveloperAppMutation,
    updateDeveloperAppMutation,
    rotateDeveloperAppSecretMutation,
    deleteDeveloperAppMutation,
  };
}
