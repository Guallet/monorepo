import type { SubscriptionDto } from '@guallet/api-client';
import { useSubscriptions } from '@guallet/api-react';
import {
  Avatar,
  Card,
  type CardProps,
  Group,
  Stack,
  Text,
  UnstyledButton,
  type UnstyledButtonProps,
} from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { AmountLabel } from '@/components/Amount/AmountLabel';
import { isIncome } from '@/features/subscriptions/models/monthlyTotals';
import {
  getCadenceLabel,
  nextPaymentDateFrom,
} from '@/features/subscriptions/models/recurrence';
import { useLocale } from '@/i18n/useLocale';

interface AccountSubscriptionsCardProps extends CardProps {
  accountId: string;
}

/** What is paid from or into an account regularly. Shows nothing without any. */
export function AccountSubscriptionsCard({
  accountId,
  ...props
}: Readonly<AccountSubscriptionsCardProps>) {
  const { t } = useTranslation();
  const { subscriptions } = useSubscriptions();
  const linked = subscriptions
    .filter((subscription) => subscription.accountId === accountId)
    .map((subscription) => ({
      subscription,
      nextPayment: subscription.startDate
        ? nextPaymentDateFrom(subscription.startDate, subscription.cadence)
        : null,
    }))
    // The next one first; those without a date last.
    .sort(
      (a, b) =>
        (a.nextPayment?.getTime() ?? Infinity) -
          (b.nextPayment?.getTime() ?? Infinity) ||
        a.subscription.name.localeCompare(b.subscription.name),
    );
  if (linked.length === 0) return null;

  return (
    <Card {...props}>
      <Text fw={600} mb="xs">
        {t(
          'feature.accounts.details.subscriptions.title',
          'Subscriptions and regular payments',
        )}
      </Text>
      <Stack gap={0}>
        {linked.map(({ subscription, nextPayment }) => (
          <AccountSubscriptionRow
            key={subscription.id}
            subscription={subscription}
            nextPayment={nextPayment}
          />
        ))}
      </Stack>
    </Card>
  );
}

interface AccountSubscriptionRowProps extends UnstyledButtonProps {
  subscription: SubscriptionDto;
  nextPayment: Date | null;
}

function AccountSubscriptionRow({
  subscription,
  nextPayment,
  ...props
}: Readonly<AccountSubscriptionRowProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const cadence = getCadenceLabel(t, subscription.cadence);

  return (
    <UnstyledButton
      display="block"
      py="sm"
      {...props}
      renderRoot={(rootProps) => (
        <Link
          to="/subscriptions/$id"
          params={{ id: subscription.id }}
          {...rootProps}
        />
      )}
    >
      <Group wrap="nowrap" gap="md">
        <Avatar src={subscription.imageUrl} radius="xl" size="md" alt="">
          {subscription.name.charAt(0).toUpperCase()}
        </Avatar>
        <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
          <Text fw={500} truncate>
            {subscription.name}
          </Text>
          <Text size="xs" c="dimmed">
            {nextPayment
              ? t(
                  'feature.accounts.details.subscriptions.schedule',
                  '{{cadence}} · next on {{date}}',
                  {
                    cadence,
                    date: nextPayment.toLocaleDateString(locale, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    }),
                  },
                )
              : cadence}
          </Text>
        </Stack>
        <AmountLabel
          colored
          size="md"
          amount={
            isIncome(subscription) ? subscription.amount : -subscription.amount
          }
          currencyCode={subscription.currency}
        />
      </Group>
    </UnstyledButton>
  );
}
