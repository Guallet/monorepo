import { useUserScopedMutation } from '../userScopedMutation';
import { useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';

export function useUserMutations() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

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
    deleteUserAccountMutation,
  };
}
