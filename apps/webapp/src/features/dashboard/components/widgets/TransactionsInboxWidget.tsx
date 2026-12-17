import { useTranslation } from 'react-i18next';
import { useTransactionInbox } from '@guallet/api-react';
import { Center, Loader, Stack, Text } from '@mantine/core';
import { IconInbox } from '@tabler/icons-react';
import { useRouter } from '@tanstack/react-router';
import { WidgetCard } from './WidgetCard';
import { WidgetEmpty } from './WidgetEmpty';
import { InboxWidgetRow } from './InboxWidgetRow';

const MAX_ITEMS = 4;

export function TransactionsInboxWidget() {
  const { t } = useTranslation();
  const { transactions, metadata, isLoading } = useTransactionInbox({
    pageSize: MAX_ITEMS,
  });
  const router = useRouter();

  const totalPending = metadata?.total ?? 0;

  return (
    <WidgetCard
      title={t('screens.dashboard.widgets.inbox.title', 'Needs a category')}
      viewAll={{
        label: t('screens.dashboard.widgets.inbox.review', 'Review'),
        onClick: () => router.navigate({ to: '/transactions/inbox' }),
      }}
    >
      {isLoading ? (
        <Center h={160}>
          <Loader size="md" />
        </Center>
      ) : transactions.length > 0 ? (
        <Stack gap="md">
          <Text size="sm" c="dimmed">
            {t('screens.dashboard.widgets.inbox.count', {
              count: totalPending,
              defaultValue_one: '{{count}} transaction to categorise',
              defaultValue_other: '{{count}} transactions to categorise',
            })}
          </Text>
          <Stack gap="sm">
            {transactions.slice(0, MAX_ITEMS).map((item) => (
              <InboxWidgetRow key={item.id} transaction={item} />
            ))}
          </Stack>
        </Stack>
      ) : (
        <WidgetEmpty
          icon={<IconInbox size={40} stroke={1.5} />}
          message={t(
            'screens.dashboard.widgets.inbox.empty',
            'Everything is categorised.',
          )}
        />
      )}
    </WidgetCard>
  );
}
