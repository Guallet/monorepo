import { AppScreen } from '@/components/layout/AppScreen';
import {
  InstitutionButton,
  InstitutionCard,
  InstitutionText,
  institutionStyles,
} from '@/features/institutions/components/InstitutionUi';
import { useAiAgents, useAiProviderConnections } from '@guallet/api-react';
import { useTheme } from '@guallet/luna-mobile';
import { ChevronRightIcon } from '@guallet/luna-mobile/icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { providerLabels } from '../aiSettings';
import { AiState } from '../components/AiState';

interface Item {
  id: string;
  title: string;
  detail: string;
}

export function AiSettingsScreen() {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const { connections, ...connectionsQuery } = useAiProviderConnections();
  const { agents, ...agentsQuery } = useAiAgents();
  const [isPulling, setIsPulling] = useState(false);
  // Without a connection the requests wait, and nothing is loading.
  const isFetching =
    connectionsQuery.fetchStatus === 'fetching' ||
    agentsQuery.fetchStatus === 'fetching';

  async function refresh() {
    setIsPulling(true);
    await Promise.all([connectionsQuery.refetch(), agentsQuery.refetch()]);
    setIsPulling(false);
  }

  return (
    <AppScreen headerTitle="AI settings">
      <ScrollView
        contentContainerStyle={{ gap: spacing.lg, padding: spacing.md }}
        refreshControl={
          <RefreshControl
            onRefresh={() => void refresh()}
            refreshing={isPulling && isFetching}
            tintColor={colors.accent.primary}
          />
        }
      >
        <ItemSection
          addLabel="Add provider"
          empty="Add an AI provider with your own API token."
          items={connections.map(
            ({ id, displayName, provider, tokenHint }) => ({
              id,
              title: displayName,
              detail: [providerLabels[provider], tokenHint]
                .filter(Boolean)
                .join(' · '),
            }),
          )}
          onAdd={() => router.push('/ai-settings/providers/new')}
          onOpen={(id) => router.push(`/ai-settings/providers/${id}`)}
          query={connectionsQuery}
          title="Providers"
        />
        <ItemSection
          addLabel="Add agent"
          empty="An agent answers in the AI assistant with the model and instructions that you choose."
          items={agents.map((agent) => ({
            id: agent.id,
            title: agent.name,
            detail: `${agent.modelName ?? agent.modelId} · ${agent.connectionDisplayName}`,
          }))}
          onAdd={() => router.push('/ai-settings/agents/new')}
          onOpen={(id) => router.push(`/ai-settings/agents/${id}`)}
          query={agentsQuery}
          title="Agents"
        />
      </ScrollView>
    </AppScreen>
  );
}

function ItemSection({
  title,
  empty,
  items,
  query,
  addLabel,
  onAdd,
  onOpen,
}: Readonly<{
  title: string;
  empty: string;
  items: Item[];
  query: { data: unknown; isLoading: boolean; refetch: () => unknown };
  addLabel: string;
  onAdd: () => void;
  onOpen: (id: string) => void;
}>) {
  const { colors, spacing } = useTheme();
  const isUnavailable = !query.isLoading && !query.data;
  return (
    <View style={{ gap: spacing.sm }}>
      <InstitutionText heading>{title}</InstitutionText>
      {query.isLoading && <AiState title="Loading…" isLoading />}
      {isUnavailable && (
        <AiState
          title={`Couldn’t load the ${title.toLowerCase()}`}
          body="Check your connection and try again."
          action="Try again"
          onAction={() => void query.refetch()}
        />
      )}
      {Boolean(query.data) && (
        <>
          {items.length === 0 && (
            <InstitutionText secondary>{empty}</InstitutionText>
          )}
          {items.map((item) => (
            <Pressable
              key={item.id}
              accessibilityLabel={`${item.title}, ${item.detail}`}
              accessibilityRole="button"
              onPress={() => onOpen(item.id)}
            >
              <InstitutionCard>
                <View style={[institutionStyles.row, { gap: spacing.sm }]}>
                  <View style={institutionStyles.copy}>
                    <InstitutionText>{item.title}</InstitutionText>
                    <InstitutionText secondary>{item.detail}</InstitutionText>
                  </View>
                  <ChevronRightIcon color={colors.text.secondary} size={20} />
                </View>
              </InstitutionCard>
            </Pressable>
          ))}
          <InstitutionButton variant="outline" onClick={onAdd}>
            {addLabel}
          </InstitutionButton>
        </>
      )}
    </View>
  );
}
