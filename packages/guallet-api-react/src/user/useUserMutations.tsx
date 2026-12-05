import { useUserScopedMutation } from '../userScopedMutation';
import { useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';

export function useUserMutations() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

  const deleteUserAccountMutation = useUserScopedMutation({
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
