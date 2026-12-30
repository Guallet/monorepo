import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';
import { primeQueryCache } from '../primeQueryCache';
import { PROPERTIES_QUERY_KEY } from './propertyCache';

export function useProperties() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [PROPERTIES_QUERY_KEY],
    queryFn: async ({ signal }) => {
      const properties = await gualletClient.properties.getAll();
      // Fill the cache with individual properties
      primeQueryCache(queryClient, signal, properties, (property) => [
        PROPERTIES_QUERY_KEY,
        property.id,
      ]);
      return properties;
    },
  });

  return { properties: query.data ?? [], ...query };
}

export function useProperty(id: string) {
  const gualletClient = useGualletClient();

  const query = useQuery({
    queryKey: [PROPERTIES_QUERY_KEY, id],
    enabled: !!id,
    queryFn: async () => await gualletClient.properties.get(id),
  });

  return { property: query.data ?? null, ...query };
}
