import { useTranslation } from 'react-i18next';
import { useAccounts } from '@guallet/api-react';
import { AccountTypeDto } from '@guallet/api-client';
import { Center, Group, Loader, Stack, Text } from '@mantine/core';
import { IconBuildingBank } from '@tabler/icons-react';
import { useRouter } from '@tanstack/react-router';
import { AmountLabel } from '@/components/Amount/AmountLabel';
import { AccountAvatar } from '@/features/accounts/components/AccountAvatar';
import { WidgetCard } from './WidgetCard';
import { WidgetEmpty } from './WidgetEmpty';

const MAX_ITEMS = 5;

export function CurrentAccountsWidget() {
  const { t } = useTranslation();
  const { accounts, isLoading } = useAccounts();
  const router = useRouter();

  const currentAccounts = accounts.filter(
    (account) =>
      account.type === AccountTypeDto.CURRENT_ACCOUNT ||
      account.type === AccountTypeDto.CREDIT_CARD,
  );
  const remaining = currentAccounts.length - MAX_ITEMS;

  return (
    <WidgetCard
      title={t(
        'screens.dashboard.widgets.currentAccounts.title',
        'Current accounts',
      )}
      viewAll={{
        label: t('screens.dashboard.widgets.viewAll', 'View all'),
        onClick: () => router.navigate({ to: '/accounts' }),
      }}
    >
      {isLoading ? (
        <Center h={160}>
          <Loader size="md" />
        </Center>
      ) : currentAccounts.length > 0 ? (
        <Stack gap="sm">
          {currentAccounts.slice(0, MAX_ITEMS).map((account) => (
            <Group key={account.id} gap="sm" wrap="nowrap">
              <AccountAvatar accountId={account.id} size={32} radius="xl" />
              <Stack gap={0} miw={0} style={{ flex: 1 }}>
                <Text size="sm" fw={600} truncate>
                  {account.name}
                </Text>
                <Text size="xs" c="dimmed" truncate>
                  {account.type === AccountTypeDto.CREDIT_CARD
                    ? t(
                        'screens.dashboard.widgets.currentAccounts.credit',
                        'Credit card',
                      )
                    : t(
                        'screens.dashboard.widgets.currentAccounts.current',
                        'Current account',
                      )}
                </Text>
              </Stack>
              <AmountLabel
                amount={Number(account.balance.amount)}
                currencyCode={account.currency}
                size="sm"
                fw={600}
                colored
              />
            </Group>
          ))}
          {remaining > 0 && (
            <Text size="xs" c="dimmed">
              {t('screens.dashboard.widgets.currentAccounts.more', {
                count: remaining,
                defaultValue_one: '{{count}} more account',
                defaultValue_other: '{{count}} more accounts',
              })}
            </Text>
          )}
        </Stack>
      ) : (
        <WidgetEmpty
          icon={<IconBuildingBank size={40} stroke={1.5} />}
          message={t(
            'screens.dashboard.widgets.currentAccounts.empty',
            'No current accounts yet.',
          )}
        />
      )}
    </WidgetCard>
  );
}
