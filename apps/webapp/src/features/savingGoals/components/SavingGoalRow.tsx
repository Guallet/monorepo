import { SavingGoalDto } from '@guallet/api-client/src/savingGoals';
import {
  Card,
  Group,
  Stack,
  Text,
  Progress,
  Badge,
  ActionIcon,
  UnstyledButton,
} from '@mantine/core';
import { IconPigMoney, IconEdit, IconTrash } from '@tabler/icons-react';
import { Money } from '@guallet/money';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { formatPercentage } from '@/utils/formatPercentage';

function getProgressColor(isCompleted: boolean, isOverdue: boolean): string {
  if (isCompleted) return 'green';
  if (isOverdue) return 'red';
  return 'blue';
}

interface SavingGoalRowProps {
  savingGoal: SavingGoalDto;
  currency: string;
  onClick: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function SavingGoalRow({
  savingGoal,
  currency,
  onClick,
  onEdit,
  onDelete,
}: Readonly<SavingGoalRowProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const {
    currentAmount,
    targetAmount,
    progressPercentage,
    isCompleted,
    isOverdue,
    targetDate,
  } = savingGoal;

  const handleCardClick = (e: React.MouseEvent) => {
    // Don't trigger card click when clicking action buttons
    if ((e.target as HTMLElement).closest('[data-action-button]')) {
      return;
    }
    onClick();
  };

  return (
    <Card
      withBorder
      shadow="sm"
      radius="md"
      p="lg"
      style={{ cursor: 'pointer' }}
      onClick={handleCardClick}
    >
      <Group justify="space-between" mb="xs">
        <Group>
          <IconPigMoney size={20} />
          {/* Its click reaches the card, which opens the goal. */}
          <UnstyledButton>
            <Text fw={500} size="lg">
              {savingGoal.name}
            </Text>
          </UnstyledButton>
        </Group>
        <Group gap="xs">
          {isCompleted && (
            <Badge color="green" size="sm">
              {t('screens.savingGoals.status.completed', 'Completed')}
            </Badge>
          )}
          {isOverdue && (
            <Badge color="red" size="sm">
              {t('screens.savingGoals.status.overdue', 'Overdue')}
            </Badge>
          )}
          {onEdit && (
            <ActionIcon
              variant="subtle"
              color="blue"
              size="sm"
              aria-label={t(
                'screens.savingGoals.row.editButton',
                'Edit saving goal',
              )}
              data-action-button
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
            >
              <IconEdit size={16} />
            </ActionIcon>
          )}
          {onDelete && (
            <ActionIcon
              variant="subtle"
              color="red"
              size="sm"
              aria-label={t(
                'screens.savingGoals.row.deleteButton',
                'Delete saving goal',
              )}
              data-action-button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
            >
              <IconTrash size={16} />
            </ActionIcon>
          )}
        </Group>
      </Group>

      {savingGoal.description && (
        <Text size="sm" c="dimmed" mb="sm">
          {savingGoal.description}
        </Text>
      )}

      <Stack gap="xs">
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {t('screens.savingGoals.row.progress', 'Progress')}
          </Text>
          <Text size="sm" fw={500}>
            {Money.fromCurrencyCode({
              amount: currentAmount,
              currencyCode: currency,
            }).format()}{' '}
            /{' '}
            {Money.fromCurrencyCode({
              amount: targetAmount,
              currencyCode: currency,
            }).format()}
          </Text>
        </Group>

        <Progress
          aria-label={savingGoal.name}
          value={progressPercentage}
          size="lg"
          color={getProgressColor(isCompleted, isOverdue)}
          striped={!isCompleted}
          animated={!isCompleted}
        />

        <Group justify="space-between">
          <Text size="xs" c="dimmed">
            {t(
              'screens.savingGoals.percentComplete',
              '{{percentage}} complete',
              { percentage: formatPercentage(progressPercentage, locale) },
            )}
          </Text>
          <Text size="xs" c="dimmed">
            {targetDate
              ? t('screens.savingGoals.row.targetDate', 'Target: {{date}}', {
                  date: new Date(targetDate).toLocaleDateString(locale, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  }),
                })
              : t('screens.savingGoals.noTargetDate', 'No target date')}
          </Text>
        </Group>

        {savingGoal.accounts.length > 0 && (
          <Text size="xs" c="dimmed">
            {t('screens.savingGoals.row.linkedAccounts', {
              count: savingGoal.accounts.length,
              defaultValue_one: '{{count}} account linked',
              defaultValue_other: '{{count}} accounts linked',
            })}
          </Text>
        )}
      </Stack>
    </Card>
  );
}
