import {
  InstitutionButton,
  InstitutionCard,
  InstitutionState,
  InstitutionText,
  institutionStyles,
} from '@/features/institutions/components/InstitutionUi';
import type {
  BankAccountDto,
  BankConnectionDto,
  BankProviderDto,
} from '@guallet/api-client';
import { useBankAccounts } from '@guallet/api-react';
import { useTheme } from '@guallet/luna-mobile';
import { CheckIcon } from '@guallet/luna-mobile/icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { canImport, getAccountDescription } from '../bankAccounts';
import { ConnectedScreen } from '../components/BankScreen';
import { BankTaskStatus } from '../components/BankTaskStatus';
import { useBankTask } from '../useBankTask';

export function BankAccountsScreen({
  providerId,
}: Readonly<{ providerId: string }>) {
  return (
    <ConnectedScreen providerId={providerId} title="Add accounts">
      {(provider, connection) => (
        <BankAccountPicker
          key={connection.id}
          connection={connection}
          provider={provider}
        />
      )}
    </ConnectedScreen>
  );
}

function BankAccountPicker({
  provider,
  connection,
}: Readonly<{ provider: BankProviderDto; connection: BankConnectionDto }>) {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const { data, isLoading, refetch } = useBankAccounts(connection.id);
  const task = useBankTask(connection.id);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const accounts = data?.accounts ?? [];
  // A reload can link accounts, or take them away.
  const selected = accounts
    .filter((account) => canImport(account) && selectedIds.includes(account.id))
    .map(({ id }) => id);
  const { job } = task.status;
  const isImported =
    job?.operation === 'import' &&
    job.status === 'completed' &&
    selected.length === 0;

  function toggle(id: string) {
    if (selected.includes(id)) {
      setSelectedIds(selected.filter((selectedId) => selectedId !== id));
      return;
    }
    setSelectedIds([...selected, id]);
  }

  function renderAccount(account: BankAccountDto) {
    const isSelected = selected.includes(account.id);
    const isDisabled = !canImport(account) || task.isLocked;
    const description = getAccountDescription(account);
    return (
      <Pressable
        key={account.id}
        accessibilityLabel={`${account.name}, ${description}`}
        accessibilityRole="checkbox"
        accessibilityState={{
          checked: isSelected || Boolean(account.linkedAccountId),
          disabled: isDisabled,
        }}
        disabled={isDisabled}
        onPress={() => toggle(account.id)}
      >
        <InstitutionCard>
          <View style={[institutionStyles.row, { gap: spacing.md }]}>
            <View style={[institutionStyles.copy, { gap: spacing.xs }]}>
              <InstitutionText>{account.name}</InstitutionText>
              <InstitutionText secondary>{description}</InstitutionText>
              {account.linkedAccountId && (
                <InstitutionText secondary>Already in Guallet</InstitutionText>
              )}
              {account.status === 'unavailable' && (
                <InstitutionText error>
                  This account is unavailable. Renew the access with your bank.
                </InstitutionText>
              )}
            </View>
            {isSelected && (
              <CheckIcon color={colors.accent.primary} size={24} />
            )}
          </View>
        </InstitutionCard>
      </Pressable>
    );
  }

  let importLabel = `Add ${selected.length} accounts`;
  if (selected.length === 0) importLabel = 'Choose accounts to add';
  if (selected.length === 1) importLabel = 'Add 1 account';

  return (
    <ScrollView
      contentContainerStyle={{ gap: spacing.md, padding: spacing.md }}
    >
      <InstitutionText secondary>
        Choose the accounts to add to Guallet. They sync once a day.
      </InstitutionText>
      {isLoading && <InstitutionState title="Loading accounts…" loading />}
      {!isLoading && !data && (
        <InstitutionState
          title="Couldn’t load the accounts"
          body="Check your internet connection and try again."
          action="Try again"
          onAction={() => void refetch()}
        />
      )}
      {data && accounts.length === 0 && (
        <InstitutionState
          title="No accounts found yet"
          body={`Connect your bank with ${provider.name}, then refresh the list.`}
        />
      )}
      {accounts.map(renderAccount)}
      <BankTaskStatus {...task.status} onRetry={task.refetchStatus} />
      {!isImported && (
        <InstitutionButton
          disabled={selected.length === 0 || task.isLocked}
          onClick={() =>
            void task.run({ operation: 'import', accountIds: selected })
          }
        >
          {importLabel}
        </InstitutionButton>
      )}
      {isImported && (
        <InstitutionButton onClick={() => router.dismissTo('/accounts')}>
          View accounts
        </InstitutionButton>
      )}
      <InstitutionButton
        disabled={task.isLocked}
        variant="outline"
        onClick={() => void task.run({ operation: 'refresh' })}
      >
        Refresh the list
      </InstitutionButton>
    </ScrollView>
  );
}
