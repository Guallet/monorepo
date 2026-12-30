import { useUserScopedMutation } from '../userScopedMutation';
import {
  CreateAccountRequest,
  UpdateAccountRequest,
} from '@guallet/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { PROPERTIES_QUERY_KEY } from '../properties/propertyCache';
import { useGualletClient } from './../GualletClientProvider';

const ACCOUNTS_QUERY_KEY = 'accounts';

export function useAccountMutations() {
  const queryClient = useQueryClient();
  const gualletClient = useGualletClient();

  const invalidateCacheData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: [ACCOUNTS_QUERY_KEY] }),
      // A mortgage's balance changes the equity of its property.
      queryClient.invalidateQueries({ queryKey: [PROPERTIES_QUERY_KEY] }),
    ]);
  };

  const createAccountMutation = useUserScopedMutation({
    mutationFn: async ({ request }: { request: CreateAccountRequest }) => {
      return await gualletClient.accounts.create(request);
    },
    onSuccess: invalidateCacheData,
    onError: async (error) => {
      console.error(error);
    },
  });

  const updateAccountMutation = useUserScopedMutation({
    mutationFn: async ({
      id,
      request,
    }: {
      id: string;
      request: UpdateAccountRequest;
    }) => {
      return await gualletClient.accounts.update(id, request);
    },
    onSuccess: invalidateCacheData,
    onError: async (error) => {
      console.error(error);
    },
  });

  const deleteAccountMutation = useUserScopedMutation({
    mutationFn: async ({ id }: { id: string }) => {
      return await gualletClient.accounts.delete(id);
    },
    onSuccess: invalidateCacheData,
    onError: async (error) => {
      console.error(error);
    },
  });

  return {
    createAccountMutation,
    updateAccountMutation,
    deleteAccountMutation,
  };
}
