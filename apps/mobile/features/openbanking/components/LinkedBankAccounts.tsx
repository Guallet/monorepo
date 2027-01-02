import {
  InstitutionButton,
  InstitutionCard,
  InstitutionText,
} from '@/features/institutions/components/InstitutionUi';
import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import type { BankAccountDto } from '@guallet/api-client';
import {
  useBankAccounts,
  useBankConnectionMutations,
} from '@guallet/api-react';
import { useAlert, useTheme, useToast } from '@guallet/luna-mobile';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { getAccountDescription } from '../bankAccounts';

interface LinkedBankAccountsProps {
  connectionId: string;
  isDisabled: boolean;
  /** Asks the provider for the accounts. */
  onRefresh: () => void;
}

export function LinkedBankAccounts({
  connectionId,
  isDisabled,
  onRefresh,
}: Readonly<LinkedBankAccountsProps>) {
  const { spacing } = useTheme();
  const router = useRouter();
  const showAlert = useAlert();
  const toast = useToast();
  const { data, isLoading, refetch } = useBankAccounts(connectionId);
  const { unlink } = useBankConnectionMutations();
  const linked = data?.accounts.filter((account) => account.linkedAccountId);

  async function unlinkAccount(accountId: string) {
    try {
      await onlineOnly(() =>
        unlink.mutateAsync({ id: connectionId, accountId }),
      );
      toast.success('Account unlinked');
    } catch (error) {
      toast.error(
        changeErrorMessage(
          error,
          'Couldn’t unlink the account. Please try again.',
        ),
      );
    }
  }

  function confirmUnlink(account: BankAccountDto) {
    showAlert({
      title: `Unlink ${account.name}?`,
      message:
        'It stops syncing. The account and its transactions stay in Guallet.',
      actions: [
        { text: 'Keep syncing', style: 'cancel' },
        {
          text: 'Unlink',
          style: 'destructive',
          onPress: () => void unlinkAccount(account.id),
        },
      ],
    });
  }

  return (
    <InstitutionCard>
      <InstitutionText heading>Linked accounts</InstitutionText>
      {isLoading && <InstitutionText secondary>Loading…</InstitutionText>}
      {!isLoading && !data && (
        <>
          <InstitutionText error>
            Couldn’t load the linked accounts.
          </InstitutionText>
          <InstitutionButton variant="outline" onClick={() => void refetch()}>
            Load accounts again
          </InstitutionButton>
        </>
      )}
      {data && !data.refreshedAt && (
        // Also after replacing the credentials, with accounts still linked.
        <>
          <InstitutionText secondary>
            Guallet hasn’t read your accounts with these credentials yet.
          </InstitutionText>
          <InstitutionButton
            disabled={isDisabled}
            variant="outline"
            onClick={onRefresh}
          >
            Find accounts
          </InstitutionButton>
        </>
      )}
      {data?.refreshedAt && linked?.length === 0 && (
        <InstitutionText secondary>
          No accounts yet. Add the ones you want to see in Guallet.
        </InstitutionText>
      )}
      {linked?.map((account) => (
        <View key={account.id} style={{ gap: spacing.xs }}>
          <InstitutionText>{account.name}</InstitutionText>
          <InstitutionText secondary>
            {getAccountDescription(account)}
          </InstitutionText>
          {account.status === 'unavailable' && (
            <InstitutionText error>
              This account is unavailable. Renew the access with your bank, or
              unlink it.
            </InstitutionText>
          )}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <InstitutionButton
              accessibilityLabel={`View ${account.name}`}
              style={{ flex: 1 }}
              variant="outline"
              onClick={() =>
                router.push(`/accounts/${account.linkedAccountId}`)
              }
            >
              View
            </InstitutionButton>
            <InstitutionButton
              accessibilityLabel={`Unlink ${account.name}`}
              disabled={isDisabled || unlink.isPending}
              style={{ flex: 1 }}
              variant="subtle"
              onClick={() => confirmUnlink(account)}
            >
              Unlink
            </InstitutionButton>
          </View>
        </View>
      ))}
    </InstitutionCard>
  );
}
