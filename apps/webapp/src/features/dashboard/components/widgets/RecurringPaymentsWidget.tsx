import { useTranslation } from 'react-i18next';
import { useSubscriptions } from '@guallet/api-react';
import { WidgetCard } from './WidgetCard';
import { Money } from '@guallet/money';
import { Center, Divider, Group, Loader, Stack, Text } from '@mantine/core';
import { IconReceipt } from '@tabler/icons-react';
import { RecurringPaymentType, RecurrenceCadence } from '@guallet/api-client';
import { WidgetEmpty } from './WidgetEmpty';
import { useRouter } from '@tanstack/react-router';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';

const MAX_ITEMS = 5;

function toMonthlyAmount(amount: number, cadence: RecurrenceCadence): number {
  switch (cadence) {
    case RecurrenceCadence.WEEKLY:
      return amount * 4.33;
    case RecurrenceCadence.BIWEEKLY:
      return amount * 2.17;
    case RecurrenceCadence.MONTHLY:
      return amount;
    case RecurrenceCadence.QUARTERLY:
      return amount / 3;
    case RecurrenceCadence.YEARLY:
      return amount / 12;
  }
}

export function RecurringPaymentsWidget() {
  const { t } = useTranslation();
  const { subscriptions, isLoading } = useSubscriptions();
  const router = useRouter();
  const defaultCurrency = useDefaultCurrency();

  const cadenceLabels: Record<RecurrenceCadence, string> = {
    [RecurrenceCadence.WEEKLY]: t('common.cadence.weekly', 'Weekly'),
    [RecurrenceCadence.BIWEEKLY]: t('common.cadence.biweekly', 'Every 2 weeks'),
    [RecurrenceCadence.MONTHLY]: t('common.cadence.monthly', 'Monthly'),
    [RecurrenceCadence.QUARTERLY]: t('common.cadence.quarterly', 'Quarterly'),
    [RecurrenceCadence.YEARLY]: t('common.cadence.yearly', 'Yearly'),
  };

  const recurringPayments = subscriptions
    .filter(
      (s) =>
        s.type === RecurringPaymentType.SUBSCRIPTION ||
        s.type === RecurringPaymentType.REGULAR_PAYMENT,
    )
    .sort(
      (a, b) =>
        toMonthlyAmount(b.amount, b.cadence) -
        toMonthlyAmount(a.amount, a.cadence),
    );

  const totalMonthly = recurringPayments.reduce(
    (sum, s) => sum + toMonthlyAmount(s.amount, s.cadence),
    0,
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
            <Text fz={24} fw={700} className="gu-money" lh={1.2}>
              {Money.fromCurrencyCode({
                amount: totalMonthly,
                currencyCode: recurringPayments[0]?.currency || defaultCurrency,
              }).format()}
            </Text>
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
