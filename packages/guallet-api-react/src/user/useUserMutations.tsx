import type { UpdateUserRequest } from '@guallet/api-client';
import { useUserScopedMutation } from '../userScopedMutation';
import { useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';

const USER_QUERY_KEY = 'user';

export function useUserMutations() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

  const updateUserMutation = useUserScopedMutation({
    // Fail at once when offline, so the form can say so.
    networkMode: 'always',
    mutationFn: async (request: UpdateUserRequest) => {
      return await gualletClient.user.updateUser(request);
    },
    onSuccess: async (user) => {
      // A profile still being loaded would put the old one back.
      await queryClient.cancelQueries({
        queryKey: [USER_QUERY_KEY],
        exact: true,
      });
      queryClient.setQueryData([USER_QUERY_KEY], user);
    },
  });

  const deleteUserAccountMutation = useUserScopedMutation({
    // Fail at once when offline. A paused request would be sent on reconnecting,
    // when a different user may be signed in.
    networkMode: 'always',
    mutationFn: async () => {
      await gualletClient.user.deleteUserAccount();
    },
    onSuccess: () => {
      queryClient.removeQueries();
    },
  });

  return {
    updateUserMutation,
    deleteUserAccountMutation,
  };
}
