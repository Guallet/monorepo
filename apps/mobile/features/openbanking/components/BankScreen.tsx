import { AppScreen } from '@/components/layout/AppScreen';
import { InstitutionState } from '@/features/institutions/components/InstitutionUi';
import type { BankConnectionDto, BankProviderDto } from '@guallet/api-client';
import { useTheme } from '@guallet/luna-mobile';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useBankConnection } from '../useBankConnection';

interface ProviderScreenProps {
  providerId: string;
  /** The title, or the name of the provider. */
  title?: string;
  children: (
    provider: BankProviderDto,
    connection: BankConnectionDto | undefined,
  ) => ReactNode;
}

/** Shows its content once it knows the provider and the user's connection. */
export function ProviderScreen({
  providerId,
  title,
  children,
}: Readonly<ProviderScreenProps>) {
  const { spacing } = useTheme();
  const router = useRouter();
  const { provider, connection, isLoading, isUnavailable, refetch } =
    useBankConnection(providerId);
  let content: ReactNode;

  if (provider && !isUnavailable) {
    content = children(provider, connection);
  } else {
    let state = (
      <InstitutionState
        title="Provider not found"
        body="Guallet doesn’t support this bank provider."
        action="See all providers"
        onAction={() => router.dismissTo('/bank-connections')}
      />
    );
    if (isUnavailable) {
      state = (
        <InstitutionState
          title="Couldn’t load your bank connections"
          body="Check your internet connection and try again."
          action="Try again"
          onAction={refetch}
        />
      );
    }
    if (isLoading) {
      state = (
        <InstitutionState title="Loading your bank connections…" loading />
      );
    }
    content = <View style={{ padding: spacing.md }}>{state}</View>;
  }

  return (
    <AppScreen headerTitle={title ?? provider?.name ?? 'Bank provider'}>
      {content}
    </AppScreen>
  );
}

interface ConnectedScreenProps {
  providerId: string;
  title: string;
  children: (
    provider: BankProviderDto,
    connection: BankConnectionDto,
  ) => ReactNode;
}

/** The same, for screens that need the connection. */
export function ConnectedScreen({
  providerId,
  title,
  children,
}: Readonly<ConnectedScreenProps>) {
  const { spacing } = useTheme();
  const router = useRouter();
  return (
    <ProviderScreen providerId={providerId} title={title}>
      {(provider, connection) => {
        if (connection) return children(provider, connection);
        return (
          <View style={{ padding: spacing.md }}>
            <InstitutionState
              title={`${provider.name} isn’t set up`}
              body="Add the credentials of your provider account first."
              action="Set up"
              onAction={() =>
                router.replace(`/bank-connections/${provider.id}/credentials`)
              }
            />
          </View>
        );
      }}
    </ProviderScreen>
  );
}
