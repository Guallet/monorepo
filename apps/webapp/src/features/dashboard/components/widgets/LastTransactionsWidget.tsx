import { useTranslation } from 'react-i18next';
import { WidgetCard } from './WidgetCard';
import { useTransactions } from '@guallet/api-react';
import { Box, Center, Loader, Stack } from '@mantine/core';
import { IconReceipt } from '@tabler/icons-react';
import { useTheme } from '@guallet/ui-react';
import { useRouter } from '@tanstack/react-router';
import { WidgetEmpty } from './WidgetEmpty';
import { TransactionRow } from '@/features/transactions/components/TransactionRow';

const MAX_ITEMS = 6;

export function LastTransactionsWidget() {
  const { t } = useTranslation();
  const { transactions, isLoading } = useTransactions();
  const { colors } = useTheme();
  const router = useRouter();

  const lastTransactions = [...transactions]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, MAX_ITEMS);

  return (
    <WidgetCard
      title={t(
        'screens.dashboard.widgets.recentTransactions.title',
        'Recent transactions',
      )}
      viewAll={{
        label: t('screens.dashboard.widgets.viewAll', 'View all'),
        onClick: () => router.navigate({ to: '/transactions' }),
      }}
    >
      {isLoading ? (
        <Center h={240}>
          <Loader size="md" />
        </Center>
      ) : lastTransactions.length > 0 ? (
        // Rows run edge to edge inside the card's padding.
        <Box
          mx="calc(var(--card-padding) * -1)"
          mb="calc(var(--card-padding) * -1)"
        >
          <Stack gap={0}>
            {lastTransactions.map((transaction) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
                style={{
                  borderTop: `1px solid ${colors.surface.border.primary}`,
                }}
              />
            ))}
          </Stack>
        </Box>
      ) : (
        <WidgetEmpty
          icon={<IconReceipt size={40} stroke={1.5} />}
          message={t(
            'screens.dashboard.widgets.recentTransactions.empty',
            'No transactions found.',
          )}
        />
      )}
    </WidgetCard>
  );
}
