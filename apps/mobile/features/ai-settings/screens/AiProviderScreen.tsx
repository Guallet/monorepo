import { useAiProviderConnections } from '@guallet/api-react';
import { AiItemScreen } from '../components/AiItemScreen';
import { ProviderForm } from '../components/ProviderForm';

export function AiProviderScreen({
  connectionId,
}: Readonly<{ connectionId: string }>) {
  const { connections, ...query } = useAiProviderConnections();
  return (
    <AiItemScreen
      item={connections.find(({ id }) => id === connectionId)}
      query={query}
      title="AI provider"
    >
      {(connection) => <ProviderForm connection={connection} />}
    </AiItemScreen>
  );
}
