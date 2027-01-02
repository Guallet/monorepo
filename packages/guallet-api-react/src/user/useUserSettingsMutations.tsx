import { useUserScopedMutation } from '../userScopedMutation';
import { useQueryClient, type NetworkMode } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';
import type { UpdateUserSettingsRequest } from '@guallet/api-client';

const USER_QUERY_KEY = 'user';

/**
 * @param options.networkMode - By default, a change made offline fails at once,
 * so the settings can say so. `online` waits for the connection instead
 */
export function useUserSettingsMutations({
  networkMode = 'always',
}: { networkMode?: NetworkMode } = {}) {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

  const updateUserSettingsMutation = useUserScopedMutation({
    networkMode,
    mutationFn: async (request: UpdateUserSettingsRequest) => {
      return await gualletClient.user.updateUserSettings(request);
    },
    onSuccess: async (settings) => {
      const queryKey = [USER_QUERY_KEY, 'settings'];
      // Settings still being loaded would put the old ones back.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, settings);
      // Two changes at once can be answered out of order.
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  return {
    updateUserSettingsMutation,
  };
}
