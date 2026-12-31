import { useUserScopedMutation } from '../userScopedMutation';
import { useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';
import type { UpdateUserSettingsRequest } from '@guallet/api-client';

const USER_QUERY_KEY = 'user';

export function useUserSettingsMutations() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

  const updateUserSettingsMutation = useUserScopedMutation({
    // Fail at once when offline, so the settings can say so.
    networkMode: 'always',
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
