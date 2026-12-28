import { useTranslation } from 'react-i18next';
import { useSubscriptions } from '@guallet/api-react';
import { WidgetCard } from './WidgetCard';
import { Money } from '@guallet/money';
import { Center, Divider, Group, Loader, Stack, Text } from '@mantine/core';
import { IconReceipt } from '@tabler/icons-react';
import { RecurrenceCadence } from '@guallet/api-client';
import { WidgetEmpty } from './WidgetEmpty';
import { useRouter } from '@tanstack/react-router';
import { useTheme } from '@guallet/ui-react';
import { formatTotals, isSameCurrency } from '@/utils/sumMoney';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import {
  isIncome,
  monthlyAmount,
  monthlyTotals,
} from '@/features/subscriptions/models/monthlyTotals';

const MAX_ITEMS = 5;

export function RecurringPaymentsWidget() {
  const { t } = useTranslation();
  const { subscriptions, isLoading } = useSubscriptions();
  const router = useRouter();
  const defaultCurrency = useDefaultCurrency();
  const { typography } = useTheme();

  const cadenceLabels: Record<RecurrenceCadence, string> = {
    [RecurrenceCadence.WEEKLY]: t('common.cadence.weekly', 'Weekly'),
    [RecurrenceCadence.BIWEEKLY]: t('common.cadence.biweekly', 'Every 2 weeks'),
    [RecurrenceCadence.MONTHLY]: t('common.cadence.monthly', 'Monthly'),
    [RecurrenceCadence.QUARTERLY]: t('common.cadence.quarterly', 'Quarterly'),
    [RecurrenceCadence.YEARLY]: t('common.cadence.yearly', 'Yearly'),
  };

  const payments = subscriptions.filter((item) => !isIncome(item));
  const totals = monthlyTotals(payments, defaultCurrency);
  const formattedTotals = formatTotals(totals);
  // Largest first within each currency: amounts in different currencies
  // can't be compared.
  const recurringPayments = totals.flatMap(({ currency }) =>
    payments
      .filter((item) => isSameCurrency(item.currency, currency.code))
      .sort((a, b) => monthlyAmount(b).compareTo(monthlyAmount(a))),
  );

  const remaining = recurringPayments.length - MAX_ITEMS;
  const displayItems = recurringPayments.slice(0, MAX_ITEMS);

  return (
    <WidgetCard
      title={t(
        'screens.dashboard.widgets.recurringPayments.title',
        'Recurring payments',
      )}
      viewAll={{
        label: t('screens.dashboard.widgets.viewAll', 'View all'),
        onClick: () => router.navigate({ to: '/subscriptions' }),
      }}
    >
      {isLoading ? (
        <Center h={160}>
          <Loader size="md" />
        </Center>
      ) : recurringPayments.length > 0 ? (
        <Stack gap="md">
          <Stack gap={2}>
            <Text size="xs" c="dimmed">
              {t(
                'screens.dashboard.widgets.recurringPayments.monthlyTotal',
                'Per month',
              )}
            </Text>
            <Group align="baseline" gap="md">
              {totals.map((total, index) => (
                <Text
                  key={total.currency.code}
                  fz={index === 0 ? typography.sizes.xl : typography.sizes.md}
                  fw={
                    index === 0
                      ? typography.weights.bold
                      : typography.weights.semibold
                  }
                  c={index === 0 ? undefined : 'dimmed'}
                  className="gu-money"
                  lh={typography.lineHeights.tight}
                >
                  {formattedTotals[index]}
                </Text>
              ))}
            </Group>
          </Stack>
          <Divider />
          <Stack gap="sm">
            {displayItems.map((item) => (
              <Group key={item.id} justify="space-between" wrap="nowrap">
                <Stack gap={0} miw={0}>
                  <Text fw={600} size="sm" truncate>
                    {item.name}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {cadenceLabels[item.cadence]}
                  </Text>
                </Stack>
                <Text
                  size="sm"
                  fw={600}
                  className="gu-money"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  {Money.fromCurrencyCode({
                    amount: item.amount,
                    currencyCode: item.currency,
                  }).format()}
                </Text>
              </Group>
            ))}
            {remaining > 0 && (
              <Text size="xs" c="dimmed">
                {t(
                  'screens.dashboard.widgets.recurringPayments.more',
                  '{{count}} more',
                  { count: remaining },
                )}
              </Text>
            )}
          </Stack>
        </Stack>
      ) : (
        <WidgetEmpty
          icon={<IconReceipt size={40} stroke={1.5} />}
          message={t(
            'screens.dashboard.widgets.recurringPayments.empty',
            'No recurring payments found.',
          )}
        />
      )}
    </WidgetCard>
  );
}
