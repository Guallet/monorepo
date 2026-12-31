import type { MoneyFormatOptions } from '@guallet/money';
import { Money } from '@guallet/money';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import {
  SubscriptionDto,
  RecurringPaymentType,
  RecurrenceCadence,
} from '@guallet/api-client';
import { useSubscriptions } from '@guallet/api-react';
import { getPressableProps } from '@guallet/ui-react';
import { Stack, Button, Text, Card, Group, Badge, Avatar } from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import { useMemo } from 'react';
import { IconPlus, IconChevronRight } from '@tabler/icons-react';
import { formatTotals } from '@/utils/sumMoney';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { isIncome, monthlyTotals } from '../models/monthlyTotals';

function getPaymentTypeBadgeColor(type: RecurringPaymentType): string {
  switch (type) {
    case RecurringPaymentType.SUBSCRIPTION:
      return 'blue';
    case RecurringPaymentType.REGULAR_PAYMENT:
      return 'orange';
    case RecurringPaymentType.REGULAR_INCOME:
      return 'green';
    default:
      return 'gray';
  }
}

function getPaymentTypeLabel(
  type: RecurringPaymentType,
  t: (key: string) => string,
): string {
  switch (type) {
    case RecurringPaymentType.SUBSCRIPTION:
      return t('screens.subscriptions.list.types.subscription');
    case RecurringPaymentType.REGULAR_PAYMENT:
      return t('screens.subscriptions.list.types.regularPayment');
    case RecurringPaymentType.REGULAR_INCOME:
      return t('screens.subscriptions.list.types.regularIncome');
    default:
      return t('screens.subscriptions.list.types.unknown');
  }
}

function getCadenceLabel(
  cadence: RecurrenceCadence,
  t: (key: string) => string,
): string {
  switch (cadence) {
    case RecurrenceCadence.WEEKLY:
      return t('screens.subscriptions.list.cadence.weekly') ?? '';
    case RecurrenceCadence.BIWEEKLY:
      return t('screens.subscriptions.list.cadence.biweekly');
    case RecurrenceCadence.MONTHLY:
      return t('screens.subscriptions.list.cadence.monthly');
    case RecurrenceCadence.QUARTERLY:
      return t('screens.subscriptions.list.cadence.quarterly');
    case RecurrenceCadence.YEARLY:
      return t('screens.subscriptions.list.cadence.yearly');
    default:
      return t('screens.subscriptions.list.cadence.unknown');
  }
}

function formatCurrency(
  amount: number,
  currency: string,
  options?: MoneyFormatOptions,
): string {
  return Money.fromCurrencyCode({ amount, currencyCode: currency }).format(
    options,
  );
}

function calculateNextPaymentDate(
  startDate: string | undefined,
  cadence: RecurrenceCadence,
): Date | null {
  if (!startDate) return null;

  const start = dayjs(startDate);
  const today = dayjs().startOf('day');

  if (start.isAfter(today)) {
    return start.toDate();
  }

  let next = start;
  while (next.isBefore(today) || next.isSame(today, 'day')) {
    switch (cadence) {
      case RecurrenceCadence.WEEKLY:
        next = next.add(1, 'week');
        break;
      case RecurrenceCadence.BIWEEKLY:
        next = next.add(2, 'weeks');
        break;
      case RecurrenceCadence.MONTHLY:
        next = next.add(1, 'month');
        break;
      case RecurrenceCadence.QUARTERLY:
        next = next.add(3, 'months');
        break;
      case RecurrenceCadence.YEARLY:
        next = next.add(1, 'year');
        break;
    }
  }

  return next.toDate();
}

function formatNextPaymentDate(
  nextDate: Date | null,
  t: TFunction,
): {
  formatted: string;
  message: string | null;
} {
  if (!nextDate) {
    return { formatted: '', message: null };
  }

  const today = dayjs().startOf('day');
  const next = dayjs(nextDate).startOf('day');
  const daysUntil = next.diff(today, 'days');

  let message: string | null = null;

  if (daysUntil === 0) {
    message = t('screens.subscriptions.list.nextPayment.today');
  } else if (daysUntil === 1) {
    message = t('screens.subscriptions.list.nextPayment.tomorrow');
  } else if (daysUntil > 1 && daysUntil <= 7) {
    message = t('screens.subscriptions.list.nextPayment.inDays', {
      count: daysUntil,
    });
  }

  const formatted = next.format('DD-MM-YYYY');

  return { formatted, message };
}

interface SubscriptionRowProps {
  subscription: SubscriptionDto;
  onClick: () => void;
}

function SubscriptionRow({
  subscription,
  onClick,
}: Readonly<SubscriptionRowProps>) {
  const { t } = useTranslation();

  const nextPaymentDate = useMemo(
    () =>
      subscription.startDate
        ? calculateNextPaymentDate(subscription.startDate, subscription.cadence)
        : null,
    [subscription.startDate, subscription.cadence],
  );

  const { formatted, message } = useMemo(
    () => formatNextPaymentDate(nextPaymentDate, t),
    [nextPaymentDate, t],
  );

  return (
    <Card
      withBorder
      shadow="sm"
      radius="md"
      padding="md"
      style={{ cursor: 'pointer' }}
      {...getPressableProps(onClick)}
    >
      <Group justify="space-between">
        <Group>
          <Avatar src={subscription.imageUrl} radius="xl" size="md">
            {subscription.name.charAt(0).toUpperCase()}
          </Avatar>
          <Stack gap={2}>
            <Text fw={500}>{subscription.name}</Text>
            <Group gap="xs">
              <Badge
                size="sm"
                color={getPaymentTypeBadgeColor(subscription.type)}
              >
                {getPaymentTypeLabel(subscription.type, t)}
              </Badge>
              <Text size="xs" c="dimmed">
                {getCadenceLabel(subscription.cadence, t)}
              </Text>
            </Group>
            {nextPaymentDate && (
              <Group gap="xs">
                <Text size="xs">
                  {t('screens.subscriptions.list.nextPayment.label')}
                </Text>
                <Text size="xs" c="dimmed">
                  {formatted}
                </Text>
                {message && (
                  <Badge size="sm" variant="light" color="blue">
                    {message}
                  </Badge>
                )}
              </Group>
            )}
          </Stack>
        </Group>
        <Group>
          <Text fw={600} size="lg">
            {formatCurrency(subscription.amount, subscription.currency)}
          </Text>
          <IconChevronRight
            size={16}
            color="var(--mantine-color-gray-6)"
            aria-hidden
          />
        </Group>
      </Group>
    </Card>
  );
}

export function SubscriptionListScreen() {
  const { t } = useTranslation();
  const navigation = useNavigate();
  const { subscriptions, isLoading } = useSubscriptions();
  const defaultCurrency = useDefaultCurrency();

  const groupedSubscriptions = useMemo(() => {
    if (isLoading || !subscriptions) {
      return { subscriptions: [], regularPayments: [], regularIncome: [] };
    }

    return {
      subscriptions: subscriptions.filter(
        (s) => s.type === RecurringPaymentType.SUBSCRIPTION,
      ),
      regularPayments: subscriptions.filter(
        (s) => s.type === RecurringPaymentType.REGULAR_PAYMENT,
      ),
      regularIncome: subscriptions.filter(
        (s) => s.type === RecurringPaymentType.REGULAR_INCOME,
      ),
    };
  }, [subscriptions, isLoading]);

  const { monthlyPayments, monthlyIncome } = useMemo(() => {
    const payments = monthlyTotals(
      subscriptions.filter((item) => !isIncome(item)),
      defaultCurrency,
    );
    const income = monthlyTotals(
      subscriptions.filter(isIncome),
      defaultCurrency,
    );
    const formatted = formatTotals([...payments, ...income]);
    return {
      monthlyPayments: formatted.slice(0, payments.length).join(' · '),
      monthlyIncome: formatted.slice(payments.length).join(' · '),
    };
  }, [subscriptions, defaultCurrency]);

  return (
    <BaseScreen
      isLoading={isLoading}
      title={t('screens.subscriptions.list.title')}
      actions={
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={() => {
            navigation({ to: '/subscriptions/new' });
          }}
        >
          {t('screens.subscriptions.list.addButton.label')}
        </Button>
      }
    >
      <Stack>
        {(monthlyPayments || monthlyIncome) && (
          <Stack gap={0}>
            {monthlyPayments && (
              <Text c="dimmed" size="sm" className="gu-money" fw="normal">
                {t(
                  'screens.subscriptions.list.estimatedMonthlyPayments',
                  'Estimated monthly payments:',
                )}{' '}
                {monthlyPayments}
              </Text>
            )}
            {monthlyIncome && (
              <Text c="dimmed" size="sm" className="gu-money" fw="normal">
                {t(
                  'screens.subscriptions.list.estimatedMonthlyIncome',
                  'Estimated monthly income:',
                )}{' '}
                {monthlyIncome}
              </Text>
            )}
          </Stack>
        )}

        {subscriptions.length === 0 && !isLoading && (
          <Card withBorder shadow="sm" radius="md" padding="xl">
            <Stack align="center" gap="md">
              <Text size="lg" c="dimmed">
                {t('screens.subscriptions.list.emptyState.title')}
              </Text>
              <Text size="sm" c="dimmed">
                {t('screens.subscriptions.list.emptyState.description')}
              </Text>
              <Button
                onClick={() => {
                  navigation({ to: '/subscriptions/new' });
                }}
              >
                {t('screens.subscriptions.list.emptyState.button.label')}
              </Button>
            </Stack>
          </Card>
        )}

        {groupedSubscriptions.subscriptions.length > 0 && (
          <Stack gap="xs">
            <Text fw={600} size="md">
              {t('screens.subscriptions.list.sections.subscriptions')} (
              {groupedSubscriptions.subscriptions.length})
            </Text>
            {groupedSubscriptions.subscriptions.map((subscription) => (
              <SubscriptionRow
                key={subscription.id}
                subscription={subscription}
                onClick={() => {
                  navigation({
                    to: '/subscriptions/$id',
                    params: { id: subscription.id },
                  });
                }}
              />
            ))}
          </Stack>
        )}

        {groupedSubscriptions.regularPayments.length > 0 && (
          <Stack gap="xs">
            <Text fw={600} size="md">
              {t('screens.subscriptions.list.sections.regularPayments')} (
              {groupedSubscriptions.regularPayments.length})
            </Text>
            {groupedSubscriptions.regularPayments.map((subscription) => (
              <SubscriptionRow
                key={subscription.id}
                subscription={subscription}
                onClick={() => {
                  navigation({
                    to: '/subscriptions/$id',
                    params: { id: subscription.id },
                  });
                }}
              />
            ))}
          </Stack>
        )}

        {groupedSubscriptions.regularIncome.length > 0 && (
          <Stack gap="xs">
            <Text fw={600} size="md">
              {t('screens.subscriptions.list.sections.regularIncome')} (
              {groupedSubscriptions.regularIncome.length})
            </Text>
            {groupedSubscriptions.regularIncome.map((subscription) => (
              <SubscriptionRow
                key={subscription.id}
                subscription={subscription}
                onClick={() => {
                  navigation({
                    to: '/subscriptions/$id',
                    params: { id: subscription.id },
                  });
                }}
              />
            ))}
          </Stack>
        )}
      </Stack>
    </BaseScreen>
  );
}
