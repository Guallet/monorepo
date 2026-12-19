import { useQuery } from '@tanstack/react-query';
import { authClient } from '@/auth/auth';

export interface OAuthPublicClient {
  client_id: string;
  client_name?: string;
  client_uri?: string;
  logo_uri?: string;
}

/** Public details of the OAuth client asking for access (signed-in only). */
export function useOAuthClient(clientId: string | undefined) {
  return useQuery({
    queryKey: ['oauth', 'public-client', clientId],
    enabled: Boolean(clientId),
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await authClient.$fetch<OAuthPublicClient>(
        '/oauth2/public-client',
        { method: 'GET', query: { client_id: clientId } },
      );
      if (error) {
        throw new Error(error.message ?? 'Unable to load the application');
      }
      return data;
    },
  });
}
