import {
  InstitutionButton,
  InstitutionCard,
  InstitutionState,
  InstitutionText,
} from '@/features/institutions/components/InstitutionUi';
import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import type { BankConnectionDto, BankProviderDto } from '@guallet/api-client';
import { useBankConnectionMutations } from '@guallet/api-react';
import { useAlert, useTheme, useToast } from '@guallet/luna-mobile';
import { useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { ProviderScreen } from '../components/BankScreen';
import { BankTaskStatus } from '../components/BankTaskStatus';
import { LinkedBankAccounts } from '../components/LinkedBankAccounts';
import { useBankTask } from '../useBankTask';
import { useSyncLabel } from '../useSyncLabel';

export function BankConnectionScreen({
  providerId,
}: Readonly<{ providerId: string }>) {
  const { spacing } = useTheme();
  const router = useRouter();
  return (
    <ProviderScreen providerId={providerId}>
      {(provider, connection) => {
        if (connection) {
          return (
            <ConnectionDetails
              key={connection.id}
              connection={connection}
              provider={provider}
            />
          );
        }
        return (
          <View style={{ padding: spacing.md }}>
            <InstitutionState
              title={`Set up ${provider.name}`}
              body="You need your own account with this provider. Guallet asks for its credentials and saves them encrypted."
              action="Add credentials"
              onAction={() =>
                router.push(`/bank-connections/${provider.id}/credentials`)
              }
            />
          </View>
        );
      }}
    </ProviderScreen>
  );
}

function ConnectionDetails({
  provider,
  connection,
}: Readonly<{ provider: BankProviderDto; connection: BankConnectionDto }>) {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const showAlert = useAlert();
  const toast = useToast();
  const getSyncLabel = useSyncLabel();
  const { remove } = useBankConnectionMutations();
  const task = useBankTask(connection.id);
  const isLocked = task.isLocked || remove.isPending;
  let disconnectLabel = 'Disconnect provider';
  if (remove.isPending) disconnectLabel = 'Disconnecting…';

  async function disconnect() {
    try {
      await onlineOnly(() => remove.mutateAsync(connection.id));
      toast.success('Provider disconnected');
      router.dismissTo('/bank-connections');
    } catch (error) {
      toast.error(
        changeErrorMessage(error, 'Couldn’t disconnect. Please try again.'),
      );
    }
  }

  function confirmDisconnect() {
    showAlert({
      title: `Disconnect ${provider.name}?`,
      message:
        'Your saved credentials are deleted and syncing stops. Your accounts and transactions stay in Guallet.',
      actions: [
        { text: 'Keep connection', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: () => void disconnect(),
        },
      ],
    });
  }

  return (
    <ScrollView
      contentContainerStyle={{ gap: spacing.lg, padding: spacing.md }}
    >
      <InstitutionCard>
        <InstitutionText heading>Connection</InstitutionText>
        <InstitutionText>
          {getSyncLabel(connection.lastSyncedAt)}
        </InstitutionText>
        <InstitutionText secondary>
          Linked accounts also sync once a day.
        </InstitutionText>
        <InstitutionButton
          disabled={isLocked}
          onClick={() => void task.run({ operation: 'sync' })}
        >
          Sync now
        </InstitutionButton>
        <BankTaskStatus {...task.status} onRetry={task.refetchStatus} />
      </InstitutionCard>

      <LinkedBankAccounts
        connectionId={connection.id}
        isDisabled={isLocked}
        onRefresh={() => void task.run({ operation: 'refresh' })}
      />
      {provider.supportsBankAuthorization && (
        <InstitutionButton
          disabled={isLocked}
          variant="outline"
          onClick={() =>
            router.push(`/bank-connections/${provider.id}/authorize`)
          }
        >
          Connect a bank
        </InstitutionButton>
      )}
      <InstitutionButton
        disabled={isLocked}
        variant="outline"
        onClick={() => router.push(`/bank-connections/${provider.id}/accounts`)}
      >
        Add accounts
      </InstitutionButton>

      <InstitutionCard>
        <InstitutionText heading>Credentials</InstitutionText>
        {connection.credentialHint && (
          <InstitutionText>
            {`Saved key: ••••${connection.credentialHint}`}
          </InstitutionText>
        )}
        <InstitutionButton
          disabled={isLocked}
          variant="outline"
          onClick={() =>
            router.push(`/bank-connections/${provider.id}/credentials`)
          }
        >
          Replace credentials
        </InstitutionButton>
        <InstitutionButton
          disabled={isLocked}
          variant="subtle"
          onClick={confirmDisconnect}
        >
          <Text style={{ color: colors.status.error }}>{disconnectLabel}</Text>
        </InstitutionButton>
      </InstitutionCard>
    </ScrollView>
  );
}
