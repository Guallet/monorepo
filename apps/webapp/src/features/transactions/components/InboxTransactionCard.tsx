import { AccountAvatar } from '@/features/accounts/components/AccountAvatar';
import { CategoryAvatar } from '@/components/Categories/CategoryAvatar';
import { CategoryPickerModal } from '@/features/categories/components/CategoryPicker/CategoryPickerModal';
import { useLocale } from '@/i18n/useLocale';
import { CategoryDto } from '@guallet/api-client';
import {
  InboxTransaction,
  useAccount,
  useCategory,
  useClassificationMutations,
  useDecisionConnection,
  useTransactionMutations,
} from '@guallet/api-react';
import { Money } from '@guallet/money';
import { ResponsiveModal, useTheme } from '@guallet/ui-react';
import {
  ActionIcon,
  Button,
  Card,
  Group,
  Stack,
  Text,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconEdit, IconX } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { InboxTransactionEditModal } from './InboxTransactionEditModal';
import { SuggestionSourceBadge } from '@/features/classification/components/SuggestionSourceBadge';

interface InboxTransactionCardProps {
  transaction: InboxTransaction;
}

export function InboxTransactionCard({
  transaction,
}: Readonly<InboxTransactionCardProps>) {
  const { colors, spacing } = useTheme();
  const { locale } = useLocale();
  const { t } = useTranslation();

  const [editOpened, { open: openEdit, close: closeEdit }] =
    useDisclosure(false);
  const [
    categoryPickerOpened,
    { open: openCategoryPicker, close: closeCategoryPicker },
  ] = useDisclosure(false);

  const { account } = useAccount(transaction.accountId);
  const { updateTransactionCategoryMutation } = useTransactionMutations();
  const { dismiss } = useClassificationMutations();
  const { connection } = useDecisionConnection();

  // Inbox transactions are uncategorised, so any category shown is a
  // suggestion: from a matching rule first, otherwise from the user's service.
  const serviceSuggestion = transaction.processedCategoryId
    ? undefined
    : transaction.suggestion;
  const displayCategoryId =
    transaction.processedCategoryId ?? serviceSuggestion?.categoryId ?? null;
  const isAutoSuggested = displayCategoryId != null;

  const { category } = useCategory(displayCategoryId);

  const amount = Number(transaction.amount);
  const money = Money.fromCurrencyCode({
    amount,
    currencyCode: transaction.currency,
  });
  const isExpense = amount < 0;

  // Bank transaction dates are calendar days stored at midnight UTC.
  const formattedDate = new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(transaction.date));

  function assignCategory(
    categoryId: string,
    successMessage: string = t(
      'screens.transactions.inbox.card.categoryUpdated',
      'Category updated',
    ),
  ) {
    updateTransactionCategoryMutation.mutate(
      { id: transaction.id, categoryId },
      {
        onSuccess: () => {
          notifications.show({ message: successMessage, color: 'green' });
        },
        onError: () => {
          notifications.show({
            title: t(
              'screens.transactions.inbox.card.categoryUpdateError.title',
              'Error',
            ),
            message: t(
              'screens.transactions.inbox.card.categoryUpdateError.message',
              'Failed to update category. Please try again.',
            ),
            color: 'red',
          });
        },
      },
    );
  }

  function handleDismiss() {
    if (!serviceSuggestion || dismiss.isPending) return;
    dismiss.mutate(serviceSuggestion.id, {
      onError: () => {
        notifications.show({
          message: t(
            'classification.dismissError',
            'Could not dismiss the suggestion. Try again.',
          ),
          color: 'red',
        });
      },
    });
  }

  function handleCategorySelected(selected: CategoryDto) {
    assignCategory(selected.id);
  }

  // Confirming accepts the rule-suggested category, which removes the
  // transaction from the inbox. Without a suggestion there is nothing to save.
  const canConfirm = displayCategoryId != null;

  function handleConfirm() {
    if (!canConfirm || updateTransactionCategoryMutation.isPending) return;
    assignCategory(
      displayCategoryId,
      t('screens.transactions.inbox.card.confirmed', 'Transaction confirmed'),
    );
  }

  return (
    <>
      <Card withBorder shadow="sm" radius="lg" padding="lg">
        <Stack gap={spacing.sm}>
          {/* Row 1: Account identity + date */}
          <Group wrap="nowrap" gap="xs">
            <AccountAvatar accountId={transaction.accountId} size={28} />
            <Text size="sm" c="dimmed" style={{ flex: 1 }} truncate>
              {account?.name ?? '—'}
            </Text>
            <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
              {formattedDate}
            </Text>
          </Group>

          {/* Row 2: Description + coloured amount */}
          <Group justify="space-between" align="flex-start" wrap="nowrap">
            <Text fw={600} style={{ flex: 1, minWidth: 0 }} lineClamp={2}>
              {transaction.description}
            </Text>
            <Text
              fw={700}
              style={{
                fontVariantNumeric: 'tabular-nums',
                color: isExpense ? colors.status.error : colors.support.primary,
                flexShrink: 0,
                marginLeft: spacing.md,
              }}
            >
              {money.format()}
            </Text>
          </Group>

          {/* Row 3: Category (tappable → category picker) + actions */}
          <Group justify="space-between" gap="sm">
            <Group gap="sm" wrap="wrap" style={{ flex: 1, minWidth: 0 }}>
              <UnstyledButton
                onClick={openCategoryPicker}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  minWidth: 0,
                }}
              >
                <CategoryAvatar categoryId={displayCategoryId} size="sm" />
                <Text
                  size="sm"
                  truncate
                  c={displayCategoryId ? undefined : 'dimmed'}
                >
                  {category?.name ??
                    t(
                      'screens.transactions.inbox.card.uncategorised',
                      'Uncategorised',
                    )}
                </Text>
              </UnstyledButton>
              {isAutoSuggested && (
                <Group gap={4} wrap="nowrap" style={{ flexShrink: 0 }}>
                  <SuggestionSourceBadge
                    source={serviceSuggestion ? 'service' : 'rule'}
                    serviceName={connection?.displayName}
                    confidence={serviceSuggestion?.confidence}
                  />
                  {serviceSuggestion && (
                    <Tooltip
                      label={t(
                        'classification.dismissTooltip',
                        'Dismiss suggestion',
                      )}
                    >
                      <ActionIcon
                        variant="subtle"
                        color="gray"
                        size="sm"
                        loading={dismiss.isPending}
                        aria-label={t(
                          'classification.dismissTooltip',
                          'Dismiss suggestion',
                        )}
                        onClick={handleDismiss}
                      >
                        <IconX size={14} strokeWidth={1.5} />
                      </ActionIcon>
                    </Tooltip>
                  )}
                </Group>
              )}
            </Group>

            <Group gap="xs" style={{ flexShrink: 0 }}>
              <Tooltip
                label={t('screens.transactions.inbox.card.editTooltip', 'Edit')}
              >
                <ActionIcon
                  variant="outline"
                  size="lg"
                  aria-label={t(
                    'screens.transactions.inbox.card.editTooltip',
                    'Edit',
                  )}
                  onClick={openEdit}
                >
                  <IconEdit size={18} strokeWidth={1.5} />
                </ActionIcon>
              </Tooltip>
              <Tooltip
                disabled={canConfirm}
                label={t(
                  'screens.transactions.inbox.card.confirmDisabledTooltip',
                  'Choose a category to confirm this transaction',
                )}
              >
                {/* data-disabled keeps hover events so the tooltip can explain why */}
                <Button
                  size="sm"
                  data-disabled={!canConfirm || undefined}
                  aria-disabled={!canConfirm}
                  loading={updateTransactionCategoryMutation.isPending}
                  leftSection={<IconCheck size={14} strokeWidth={2} />}
                  onClick={handleConfirm}
                >
                  {t(
                    'screens.transactions.inbox.card.confirmButton',
                    'Confirm',
                  )}
                </Button>
              </Tooltip>
            </Group>
          </Group>
        </Stack>
      </Card>

      {/* Category picker — direct tap shortcut */}
      <ResponsiveModal
        opened={categoryPickerOpened}
        onClose={closeCategoryPicker}
        title={t('components.categoryPicker.modal.title', 'Select category')}
        size="lg"
      >
        <CategoryPickerModal
          mode="single"
          selectedCategory={category ?? null}
          onSelectionChanged={handleCategorySelected}
          close={closeCategoryPicker}
        />
      </ResponsiveModal>

      {/* Full edit modal — notes + category */}
      <InboxTransactionEditModal
        transaction={transaction}
        opened={editOpened}
        onClose={closeEdit}
      />
    </>
  );
}
