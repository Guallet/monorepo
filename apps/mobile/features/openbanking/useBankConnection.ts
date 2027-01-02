import { useBankConnections, useBankProviders } from '@guallet/api-react';

/** A provider and the user's connection to it. There is at most one of each. */
export function useBankConnection(providerId: string) {
  const providers = useBankProviders();
  const connections = useBankConnections();
  return {
    provider: providers.data?.find(({ id }) => id === providerId),
    connection: connections.data?.find(
      (connection) => connection.providerId === providerId,
    ),
    isLoading: providers.isLoading || connections.isLoading,
    /** Also without a connection to the internet, where the request waits. */
    isUnavailable: !providers.data || !connections.data,
    refetch: () => {
      void providers.refetch();
      void connections.refetch();
    },
  };
}
