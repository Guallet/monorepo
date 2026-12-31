import type { MoneyFormatOptions } from '@guallet/money';
import { Money } from '@guallet/money';
import { AppSection } from '@/components/Cards/AppSection';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { RecurringPaymentType, RecurrenceCadence } from '@guallet/api-client';
import { useSubscription, useSubscriptionsMutations } from '@guallet/api-react';
import {
  Stack,
  Group,
  Button,
  Text,
  Avatar,
  Badge,
  Loader,
  Modal,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useNavigate, notFound } from '@tanstack/react-router';
import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { fromApiDate } from '../models/subscriptionForm';

interface SubscriptionDetailsScreenProps {
  subscriptionId: string;
}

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

function getPaymentTypeLabel(t: TFunction, type: RecurringPaymentType): string {
  switch (type) {
    case RecurringPaymentType.SUBSCRIPTION:
      return t('screens.subscriptions.list.types.subscription', 'Subscription');
    case RecurringPaymentType.REGULAR_PAYMENT:
      return t(
        'screens.subscriptions.list.types.regularPayment',
        'Regular Payment',
      );
    case RecurringPaymentType.REGULAR_INCOME:
      return t(
        'screens.subscriptions.list.types.regularIncome',
        'Regular Income',
      );
    default:
      return t('screens.subscriptions.list.types.unknown', 'Unknown');
  }
}

function getCadenceLabel(t: TFunction, cadence: RecurrenceCadence): string {
  switch (cadence) {
    case RecurrenceCadence.WEEKLY:
      return t('screens.subscriptions.list.cadence.weekly', 'Weekly');
    case RecurrenceCadence.BIWEEKLY:
      return t('screens.subscriptions.list.cadence.biweekly', 'Bi-weekly');
    case RecurrenceCadence.MONTHLY:
      return t('screens.subscriptions.list.cadence.monthly', 'Monthly');
    case RecurrenceCadence.QUARTERLY:
      return t('screens.subscriptions.list.cadence.quarterly', 'Quarterly');
    case RecurrenceCadence.YEARLY:
      return t('screens.subscriptions.list.cadence.yearly', 'Yearly');
    default:
      return t('screens.subscriptions.list.cadence.unknown', 'Unknown');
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

export function SubscriptionDetailsScreen({
  subscriptionId,
}: Readonly<SubscriptionDetailsScreenProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const navigation = useNavigate();
  const { subscription, isLoading } = useSubscription(subscriptionId);
  const { deleteSubscriptionMutation } = useSubscriptionsMutations();

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  function showDeleteModal() {
    setIsDeleteModalOpen(true);
  }

  function hideModal() {
    setIsDeleteModalOpen(false);
  }

  async function handleDelete() {
    try {
      await deleteSubscriptionMutation.mutateAsync({ id: subscriptionId });
      notifications.show({
        title: t(
          'screens.subscriptions.details.delete.success.title',
          'Subscription deleted',
        ),
        message: t(
          'screens.subscriptions.details.delete.success.message',
          'The subscription has been deleted',
        ),
        color: 'green',
      });
      navigation({ to: '/subscriptions' });
    } catch (error) {
      console.error('Error deleting subscription', error);
      notifications.show({
        title: t('screens.subscriptions.details.delete.error.title', 'Error'),
        message: t(
          'screens.subscriptions.details.delete.error.message',
          'Failed to delete subscription',
        ),
        color: 'red',
      });
    }
  }

  if (isLoading) {
    return <Loader />;
  }

  if (!subscription) {
    throw notFound();
  }

  return (
    <BaseScreen
      isLoading={isLoading}
      title={
        subscription?.name ??
        t('screens.subscriptions.details.title', 'Subscription')
      }
    >
      <Modal
        centered
        opened={isDeleteModalOpen}
        onClose={hideModal}
        title={t(
          'screens.subscriptions.details.delete.confirm.title',
          'Delete subscription',
        )}
        size="auto"
      >
        <Stack>
          <Text>
            {t(
              'screens.subscriptions.details.delete.confirm.message',
              'Are you sure you want to delete this subscription?',
            )}
          </Text>
          <Text size="sm" c="dimmed">
            {t(
              'components.dialogs.delete.subWarning.text',
              'This action cannot be undone.',
            )}
          </Text>
          <Group justify="flex-end">
            <Button variant="outline" onClick={hideModal}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              color="red"
              onClick={handleDelete}
              loading={deleteSubscriptionMutation.isPending}
            >
              {t('screens.subscriptions.details.deleteButton', 'Delete')}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Stack>
        {/* Header */}
        <Group>
          <Avatar src={subscription.imageUrl} radius="xl" size="xl">
            {subscription.name.charAt(0).toUpperCase()}
          </Avatar>
          <Stack gap={4}>
            <Text size="xl" fw={700}>
              {subscription.name}
            </Text>
            <Badge
              size="md"
              color={getPaymentTypeBadgeColor(subscription.type)}
            >
              {getPaymentTypeLabel(t, subscription.type)}
            </Badge>
          </Stack>
        </Group>

        {/* Details Section */}
        <AppSection
          title={t('screens.subscriptions.details.section', 'Details')}
        >
          <Stack gap="md">
            <Group justify="space-between">
              <Text c="dimmed">
                {t('screens.subscriptions.details.amount', 'Amount')}
              </Text>
              <Text fw={600} size="lg">
                {formatCurrency(subscription.amount, subscription.currency)}
              </Text>
            </Group>
            <Group justify="space-between">
              <Text c="dimmed">
                {t('screens.subscriptions.details.frequency', 'Frequency')}
              </Text>
              <Text fw={500}>{getCadenceLabel(t, subscription.cadence)}</Text>
            </Group>
            <Group justify="space-between">
              <Text c="dimmed">
                {t('screens.subscriptions.details.startDate', 'Start Date')}
              </Text>
              <Text fw={500}>
                {subscription.startDate
                  ? fromApiDate(subscription.startDate).toLocaleDateString(
                      locale,
                      {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      },
                    )
                  : '—'}
              </Text>
            </Group>
            <Group justify="space-between">
              <Text c="dimmed">
                {t('screens.subscriptions.details.currency', 'Currency')}
              </Text>
              <Text fw={500}>{subscription.currency}</Text>
            </Group>
            <Group justify="space-between">
              <Text c="dimmed">
                {t('screens.subscriptions.details.type', 'Type')}
              </Text>
              <Text fw={500}>{getPaymentTypeLabel(t, subscription.type)}</Text>
            </Group>
          </Stack>
        </AppSection>

        {/* Cost Summary */}
        <AppSection
          title={t('screens.subscriptions.details.costSummary', 'Cost summary')}
        >
          <Stack gap="md">
            <Group justify="space-between">
              <Text c="dimmed">
                {t(
                  'screens.subscriptions.details.monthlyEstimate',
                  'Monthly estimate',
                )}
              </Text>
              <Text fw={500}>
                {formatCurrency(
                  calculateMonthlyAmount(
                    subscription.amount,
                    subscription.cadence,
                  ),
                  subscription.currency,
                )}
              </Text>
            </Group>
            <Group justify="space-between">
              <Text c="dimmed">
                {t(
                  'screens.subscriptions.details.yearlyEstimate',
                  'Yearly estimate',
                )}
              </Text>
              <Text fw={500}>
                {formatCurrency(
                  calculateYearlyAmount(
                    subscription.amount,
                    subscription.cadence,
                  ),
                  subscription.currency,
                )}
              </Text>
            </Group>
          </Stack>
        </AppSection>

        {/* Actions */}
        <Stack>
          <Button
            fullWidth
            onClick={() => {
              navigation({
                to: '/subscriptions/$id/edit',
                params: { id: subscription.id },
              });
            }}
          >
            {t('screens.subscriptions.details.editButton', 'Edit')}
          </Button>
          <Button
            fullWidth
            color="red"
            variant="outline"
            onClick={showDeleteModal}
          >
            {t('screens.subscriptions.details.deleteButton', 'Delete')}
          </Button>
          <Button
            fullWidth
            variant="subtle"
            onClick={() => {
              navigation({ to: '/subscriptions' });
            }}
          >
            {t('screens.subscriptions.details.backButton', 'Back to list')}
          </Button>
        </Stack>
      </Stack>
    </BaseScreen>
  );
}

function calculateMonthlyAmount(
  amount: number,
  cadence: RecurrenceCadence,
): number {
  switch (cadence) {
    case RecurrenceCadence.WEEKLY:
      return amount * 4;
    case RecurrenceCadence.BIWEEKLY:
      return amount * 2;
    case RecurrenceCadence.MONTHLY:
      return amount;
    case RecurrenceCadence.QUARTERLY:
      return amount / 3;
    case RecurrenceCadence.YEARLY:
      return amount / 12;
    default:
      return amount;
  }
}

function calculateYearlyAmount(
  amount: number,
  cadence: RecurrenceCadence,
): number {
  switch (cadence) {
    case RecurrenceCadence.WEEKLY:
      return amount * 52;
    case RecurrenceCadence.BIWEEKLY:
      return amount * 26;
    case RecurrenceCadence.MONTHLY:
      return amount * 12;
    case RecurrenceCadence.QUARTERLY:
      return amount * 4;
    case RecurrenceCadence.YEARLY:
      return amount;
    default:
      return amount;
  }
}
