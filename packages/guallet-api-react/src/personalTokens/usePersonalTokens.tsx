import { useQuery } from '@tanstack/react-query';
import { useGualletClient } from '../GualletClientProvider';

export const PERSONAL_TOKENS_QUERY_KEY = 'personalTokens';

export function usePersonalTokens() {
  const gualletClient = useGualletClient();

  const query = useQuery({
    queryKey: [PERSONAL_TOKENS_QUERY_KEY],
    queryFn: async () => {
      return await gualletClient.personalTokens.getAll();
    },
  });

  return {
    personalTokens: query.data ?? [],
    ...query,
  };
}
