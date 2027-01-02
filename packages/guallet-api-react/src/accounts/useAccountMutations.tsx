import { useUserScopedMutation } from '../userScopedMutation';
import {
  AccountDto,
  CreateAccountRequest,
  SubscriptionDto,
  UpdateAccountRequest,
} from '@guallet/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { PROPERTIES_QUERY_KEY } from '../properties/propertyCache';
import { refreshAfterAccountChange } from './refreshAfterAccountChange';
import { useGualletClient } from './../GualletClientProvider';

const ACCOUNTS_QUERY_KEY = 'accounts';
const SAVING_GOALS_QUERY_KEY = 'savingGoals';
// What an account's transactions and balance count towards.
const DEPENDENT_QUERY_KEYS = [
  'transactions',
  'budgets',
  'reports',
  'openbanking',
  'subscriptions',
];

export function useAccountMutations() {
  const queryClient = useQueryClient();
  const gualletClient = useGualletClient();

  const invalidateCacheData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: [ACCOUNTS_QUERY_KEY] }),
      // A mortgage's balance changes the equity of its property.
      queryClient.invalidateQueries({ queryKey: [PROPERTIES_QUERY_KEY] }),
      // Goals add up the balances, and follow the currency.
      queryClient.invalidateQueries({ queryKey: [SAVING_GOALS_QUERY_KEY] }),
    ]);
  };

  const createAccountMutation = useUserScopedMutation({
    mutationFn: async ({ request }: { request: CreateAccountRequest }) => {
      return await gualletClient.accounts.create(request);
    },
    onSuccess: () => refreshAfterAccountChange(queryClient),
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
    onSuccess: () => refreshAfterAccountChange(queryClient),
    onError: async (error) => {
      console.error(error);
    },
  });

  const deleteAccountMutation = useUserScopedMutation({
    mutationFn: async ({ id }: { id: string }) => {
      return await gualletClient.accounts.delete(id);
    },
    onSuccess: (_, { id }) => {
      // At once: the refetch below isn't awaited, and may fail.
      queryClient.setQueryData<AccountDto[]>([ACCOUNTS_QUERY_KEY], (accounts) =>
        accounts?.filter((account) => account?.id !== id),
      );
      // An edit form fills from the cache. It would send the deleted account.
      const unlink = (subscription: SubscriptionDto): SubscriptionDto =>
        subscription.accountId === id
          ? { ...subscription, accountId: undefined }
          : subscription;
      queryClient.setQueriesData<SubscriptionDto | SubscriptionDto[]>(
        { queryKey: ['subscriptions'] },
        (cached) =>
          Array.isArray(cached) ? cached.map(unlink) : cached && unlink(cached),
      );
      // Not awaited: the screen of the deleted account would wait for its own
      // query, which can only fail now, before it could close.
      void invalidateCacheData();
      // Deleting an account deletes its transactions too.
      for (const key of DEPENDENT_QUERY_KEYS) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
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
