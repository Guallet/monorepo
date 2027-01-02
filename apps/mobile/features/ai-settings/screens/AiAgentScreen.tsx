import { useAiAgents, useAiProviderConnections } from '@guallet/api-react';
import { AgentForm } from '../components/AgentForm';
import { AiItemScreen } from '../components/AiItemScreen';

export function AiAgentScreen({ agentId }: Readonly<{ agentId: string }>) {
  const { agents, ...agentsQuery } = useAiAgents();
  const { connections, ...connectionsQuery } = useAiProviderConnections();
  const agent = agents.find(({ id }) => id === agentId);
  // The form needs both.
  const isMissingProviders = agentsQuery.data && !connectionsQuery.data;
  const query = isMissingProviders ? connectionsQuery : agentsQuery;
  const item = connectionsQuery.data ? agent : undefined;

  return (
    <AiItemScreen item={item} query={query} title="Agent">
      {(shown) => <AgentForm agent={shown} connections={connections} />}
    </AiItemScreen>
  );
}
