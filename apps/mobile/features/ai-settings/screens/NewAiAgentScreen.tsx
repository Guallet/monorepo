import { AppScreen } from '@/components/layout/AppScreen';
import { useAiProviderConnections } from '@guallet/api-react';
import { useRouter } from 'expo-router';
import { AgentForm } from '../components/AgentForm';
import { AiState } from '../components/AiState';

export function NewAiAgentScreen() {
  return (
    <AppScreen headerTitle="New agent">
      <NewAgent />
    </AppScreen>
  );
}

function NewAgent() {
  const router = useRouter();
  const { connections, data, isLoading, refetch } = useAiProviderConnections();
  if (isLoading) return <AiState title="Loading…" isLoading />;
  if (!data) {
    return (
      <AiState
        title="Couldn’t load your providers"
        body="Check your connection and try again."
        action="Try again"
        onAction={() => void refetch()}
      />
    );
  }
  if (connections.length === 0) {
    return (
      <AiState
        title="Add a provider first"
        body="An agent uses a model of your own AI provider."
        action="Add provider"
        onAction={() => router.replace('/ai-settings/providers/new')}
      />
    );
  }
  return <AgentForm connections={connections} />;
}
