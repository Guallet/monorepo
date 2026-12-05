import { useUserScopedMutation } from '../userScopedMutation';
import {
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '@guallet/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';

const CATEGORIES_QUERY_KEY = 'categories';

export function useCategoryMutations() {
  const queryClient = useQueryClient();
  const gualletClient = useGualletClient();

  const createCategoryMutation = useUserScopedMutation({
    mutationFn: async ({ request }: { request: CreateCategoryRequest }) => {
      return await gualletClient.categories.create(request);
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({
        queryKey: [CATEGORIES_QUERY_KEY],
      });
    },
    onError: async (error) => {
      console.error(error);
    },
  });

  const updateCategoryMutation = useUserScopedMutation({
    mutationFn: async ({
      id,
      request,
    }: {
      id: string;
      request: UpdateCategoryRequest;
    }) => {
      return await gualletClient.categories.update({
        id: id,
        dto: request,
      });
    },
    onSuccess: async (data) => {
      queryClient.invalidateQueries({
        queryKey: [CATEGORIES_QUERY_KEY, data.id],
      });
    },
    onError: async (error) => {
      console.error(error);
    },
  });

  const deleteCategoryMutation = useUserScopedMutation({
    mutationFn: async ({ id }: { id: string }) => {
      return await gualletClient.categories.delete(id);
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({
        queryKey: [CATEGORIES_QUERY_KEY],
      });
    },
    onError: async (error) => {
      console.error(error);
    },
  });

  return {
    createCategoryMutation,
    updateCategoryMutation,
    deleteCategoryMutation,
  };
}

export function useSeedDefaultCategoriesMutation() {
  const queryClient = useQueryClient();
  const gualletClient = useGualletClient();

  return useUserScopedMutation({
    mutationFn: async () => {
      return await gualletClient.categories.seedDefaults();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CATEGORIES_QUERY_KEY] });
    },
    onError: (error) => {
      console.error(error);
    },
  });
}
