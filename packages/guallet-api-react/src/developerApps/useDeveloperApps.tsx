import { useQuery } from '@tanstack/react-query';
import { useGualletClient } from '../GualletClientProvider';

export const DEVELOPER_APPS_QUERY_KEY = 'developerApps';

export function useDeveloperApps() {
  const gualletClient = useGualletClient();

  const query = useQuery({
    queryKey: [DEVELOPER_APPS_QUERY_KEY],
    queryFn: async () => {
      return await gualletClient.developerApps.getAll();
    },
  });

  return {
    developerApps: query.data ?? [],
    ...query,
  };
}

export function useDeveloperApp(clientId: string) {
  const gualletClient = useGualletClient();

  const query = useQuery({
    queryKey: [DEVELOPER_APPS_QUERY_KEY, clientId],
    queryFn: async () => {
      return await gualletClient.developerApps.get(clientId);
    },
  });

  return {
    developerApp: query.data,
    ...query,
  };
}
