import { useUserScopedMutation } from '../userScopedMutation';
import {
  CreateInstitutionRequest,
  UpdateInstitutionRequest,
} from '@guallet/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from '../GualletClientProvider';

const INSTITUTIONS_QUERY_KEY = 'institutions';

export function useInstitutionMutations() {
  const queryClient = useQueryClient();
  const gualletClient = useGualletClient();

  const createInstitutionMutation = useUserScopedMutation({
    mutationFn: async ({ request }: { request: CreateInstitutionRequest }) => {
      return await gualletClient.institutions.create(request);
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({
        queryKey: [INSTITUTIONS_QUERY_KEY],
      });
    },
    onError: async (error) => {
      console.error(error);
    },
  });

  const updateInstitutionMutation = useUserScopedMutation({
    mutationFn: async ({
      id,
      request,
    }: {
      id: string;
      request: UpdateInstitutionRequest;
    }) => {
      return await gualletClient.institutions.edit(id, request);
    },
    onSuccess: async (data) => {
      queryClient.invalidateQueries({
        queryKey: [INSTITUTIONS_QUERY_KEY, data.id],
      });
    },
    onError: async (error) => {
      console.error(error);
    },
  });

  return {
    createInstitutionMutation,
    updateInstitutionMutation,
  };
}
