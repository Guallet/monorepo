import { useUserScopedMutation } from '../userScopedMutation';
import { useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';
import {
  CreateTransactionRequest,
  UpdateTransactionRequest,
} from '@guallet/api-client';

const TRANSACTIONS_QUERY_KEY = 'transactions';

export function useTransactionMutations() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

  const createTransactionMutation = useUserScopedMutation({
    mutationFn: async (request: CreateTransactionRequest) => {
      return await gualletClient.transactions.create({
        request,
      });
    },
    onSuccess: (data) => {
      // Add the new transaction to the cache
      queryClient.setQueryData([TRANSACTIONS_QUERY_KEY, data.id], data);
    },
    onError: (error, variables) => {
      console.error(error, variables);
    },
  });

  const updateTransactionNotesMutation = useUserScopedMutation({
    mutationFn: async ({ id, notes }: { id: string; notes: string }) => {
      return await gualletClient.transactions.updateTransactionNotes({
        transactionId: id,
        notes,
      });
    },
    onSuccess: async (data) => {
      queryClient.setQueryData([TRANSACTIONS_QUERY_KEY, data.id], data);
      await queryClient.invalidateQueries({
        queryKey: [TRANSACTIONS_QUERY_KEY],
      });
    },
    onError: (error, variables) => {
      console.error(error, variables);
    },
  });

  const updateTransactionCategoryMutation = useUserScopedMutation({
    mutationFn: async ({
      id,
      categoryId,
    }: {
      id: string;
      categoryId: string;
    }) => {
      return await gualletClient.transactions.updateTransactionCategory({
        transactionId: id,
        categoryId,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [TRANSACTIONS_QUERY_KEY],
      });
    },
    onError: (error, variables) => {
      console.error(error, variables);
    },
  });

  const updateTransactionMutation = useUserScopedMutation({
    mutationFn: async ({
      id,
      request,
    }: {
      id: string;
      request: UpdateTransactionRequest;
    }) => {
      return await gualletClient.transactions.update({
        transactionId: id,
        request,
      });
    },
    onSuccess: async (data) => {
      queryClient.setQueryData([TRANSACTIONS_QUERY_KEY, data.id], data);
      await queryClient.invalidateQueries({
        queryKey: [TRANSACTIONS_QUERY_KEY],
      });
    },
    onError: (error, variables) => {
      console.error(error, variables);
    },
  });

  const deleteTransactionMutation = useUserScopedMutation({
    mutationFn: async ({ id }: { id: string }) => {
      return await gualletClient.transactions.delete(id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [TRANSACTIONS_QUERY_KEY],
      });
    },
    onError: (error, variables) => {
      console.error(error, variables);
    },
  });

  const confirmTransactionInboxItemMutation = useUserScopedMutation({
    mutationFn: async ({ id }: { id: string }) => {
      return await gualletClient.transactions.confirmInboxItem(id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [TRANSACTIONS_QUERY_KEY],
      });
    },
  });

  return {
    createTransactionMutation,
    updateTransactionNotesMutation,
    updateTransactionCategoryMutation,
    updateTransactionMutation,
    deleteTransactionMutation,
    confirmTransactionInboxItemMutation,
  };
}
