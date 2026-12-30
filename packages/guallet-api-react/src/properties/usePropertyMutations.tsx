import { useUserScopedMutation } from '../userScopedMutation';
import {
  CreatePropertyRequest,
  MoneyDto,
  PropertyDto,
  UpdatePropertyRequest,
} from '@guallet/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';
import { PROPERTIES_QUERY_KEY } from './useProperties';

export function usePropertyMutations() {
  const queryClient = useQueryClient();
  const gualletClient = useGualletClient();

  const refreshList = async () => {
    await queryClient.invalidateQueries({
      queryKey: [PROPERTIES_QUERY_KEY],
      exact: true,
    });
  };
  const saveProperty = async (property: PropertyDto) => {
    queryClient.setQueryData([PROPERTIES_QUERY_KEY, property.id], property);
    await refreshList();
  };
  const onError = (error: Error) => {
    console.error(error);
  };

  const createPropertyMutation = useUserScopedMutation({
    mutationFn: async ({ request }: { request: CreatePropertyRequest }) =>
      await gualletClient.properties.create(request),
    onSuccess: saveProperty,
    onError,
  });

  const updatePropertyMutation = useUserScopedMutation({
    mutationFn: async ({
      id,
      request,
    }: {
      id: string;
      request: UpdatePropertyRequest;
    }) => await gualletClient.properties.update(id, request),
    onSuccess: saveProperty,
    onError,
  });

  const deletePropertyMutation = useUserScopedMutation({
    mutationFn: async ({ id }: { id: string }) =>
      await gualletClient.properties.delete(id),
    onSuccess: async (_data, { id }) => {
      queryClient.removeQueries({ queryKey: [PROPERTIES_QUERY_KEY, id] });
      await refreshList();
    },
    onError,
  });

  const setValuationMutation = useUserScopedMutation({
    mutationFn: async ({
      id,
      date,
      value,
    }: {
      id: string;
      date: string;
      value: MoneyDto;
    }) => await gualletClient.properties.setValuation(id, date, value),
    onSuccess: saveProperty,
    onError,
  });

  const deleteValuationMutation = useUserScopedMutation({
    mutationFn: async ({ id, date }: { id: string; date: string }) =>
      await gualletClient.properties.deleteValuation(id, date),
    onSuccess: saveProperty,
    onError,
  });

  return {
    createPropertyMutation,
    updatePropertyMutation,
    deletePropertyMutation,
    setValuationMutation,
    deleteValuationMutation,
  };
}
