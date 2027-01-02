import { AppScreen } from '@/components/layout/AppScreen';
import {
  InstitutionCard,
  InstitutionLogo,
  InstitutionState,
  InstitutionText,
  institutionStyles,
} from '@/features/institutions/components/InstitutionUi';
import type { BankProviderDto } from '@guallet/api-client';
import { useBankConnections, useBankProviders } from '@guallet/api-react';
import { useTheme } from '@guallet/luna-mobile';
import { ChevronRightIcon } from '@guallet/luna-mobile/icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSyncLabel } from '../useSyncLabel';

export function BankConnectionsScreen() {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const getSyncLabel = useSyncLabel();
  const providers = useBankProviders();
  const connections = useBankConnections();
  const [isPulling, setIsPulling] = useState(false);

  async function refresh() {
    setIsPulling(true);
    await Promise.all([providers.refetch(), connections.refetch()]);
    setIsPulling(false);
  }

  function renderProvider(provider: BankProviderDto) {
    const connection = connections.data?.find(
      ({ providerId }) => providerId === provider.id,
    );
    let status = 'Not set up';
    if (connection) status = getSyncLabel(connection.lastSyncedAt);
    return (
      <Pressable
        key={provider.id}
        accessibilityLabel={`${provider.name}, ${status}`}
        accessibilityRole="button"
        onPress={() => router.push(`/bank-connections/${provider.id}`)}
      >
        <InstitutionCard>
          <View style={[institutionStyles.row, { gap: spacing.md }]}>
            <InstitutionLogo name={provider.name} />
            <View style={[institutionStyles.copy, { gap: spacing.xs }]}>
              <InstitutionText>{provider.name}</InstitutionText>
              <InstitutionText secondary>{status}</InstitutionText>
            </View>
            <ChevronRightIcon color={colors.text.secondary} size={24} />
          </View>
        </InstitutionCard>
      </Pressable>
    );
  }

  const isLoading = providers.isLoading || connections.isLoading;
  const isReady = Boolean(providers.data && connections.data);
  const isFetching =
    providers.fetchStatus === 'fetching' ||
    connections.fetchStatus === 'fetching';

  return (
    <AppScreen headerTitle="Bank connections">
      <ScrollView
        contentContainerStyle={{ gap: spacing.md, padding: spacing.md }}
        refreshControl={
          <RefreshControl
            onRefresh={() => void refresh()}
            // Without the internet the requests wait, and nothing is loading.
            refreshing={isPulling && isFetching}
            tintColor={colors.accent.primary}
          />
        }
      >
        <InstitutionText secondary>
          Guallet reads your balances and transactions through a provider that
          you sign up with. Your credentials are encrypted and never shown
          again.
        </InstitutionText>
        {isLoading && (
          <InstitutionState title="Loading your bank connections…" loading />
        )}
        {!isLoading && !isReady && (
          <InstitutionState
            title="Couldn’t load your bank connections"
            body="Check your internet connection and try again."
            action="Try again"
            onAction={() => void refresh()}
          />
        )}
        {isReady && providers.data?.map(renderProvider)}
      </ScrollView>
    </AppScreen>
  );
}
