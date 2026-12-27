import { useQuery } from '@tanstack/react-query';
import { useGualletClient } from '../GualletClientProvider';

export const CONNECTED_APPS_QUERY_KEY = 'connectedApps';

export function useConnectedApps() {
  const gualletClient = useGualletClient();

  const query = useQuery({
    queryKey: [CONNECTED_APPS_QUERY_KEY],
    queryFn: async () => {
      return await gualletClient.connectedApps.getAll();
    },
  });

  return {
    connectedApps: query.data ?? [],
    ...query,
  };
}

/** Details of an app asking for access, for the consent page. */
export function useOAuthAppInfo(clientId: string | undefined) {
  const gualletClient = useGualletClient();

  const query = useQuery({
    queryKey: [CONNECTED_APPS_QUERY_KEY, 'appInfo', clientId],
    enabled: Boolean(clientId),
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      return await gualletClient.connectedApps.getAppInfo(clientId ?? '');
    },
  });

  return {
    appInfo: query.data,
    ...query,
  };
}
