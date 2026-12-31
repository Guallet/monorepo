import { BaseScreen } from '@/components/Screens/BaseScreen';
import { SavingGoalDto } from '@guallet/api-client/src/savingGoals';
import { useSavingGoal, useAccounts } from '@guallet/api-react';
import {
  Stack,
  Button,
  Text,
  Group,
  Card,
  Progress,
  Badge,
  Grid,
  ActionIcon,
  List,
  Alert,
} from '@mantine/core';
import {
  IconPigMoney,
  IconEdit,
  IconArrowLeft,
  IconCalendar,
  IconCurrencyDollar,
  IconBuildingBank,
  IconInfoCircle,
} from '@tabler/icons-react';
import { Money } from '@guallet/money';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { useLocale } from '@/i18n/useLocale';
import { formatPercentage } from '@/utils/formatPercentage';
import type { TFunction } from 'i18next';
import { Trans, useTranslation } from 'react-i18next';

function getDaysRemainingText(
  t: TFunction,
  daysRemaining: number,
  isCompleted: boolean,
): string {
  if (daysRemaining > 0) {
    return t('screens.savingGoals.details.daysRemaining', {
      count: daysRemaining,
      defaultValue_one: '{{count}} day remaining to reach your goal',
      defaultValue_other: '{{count}} days remaining to reach your goal',
    });
  }
  if (isCompleted) {
    return t(
      'screens.savingGoals.details.reached',
      "Congratulations! You've reached your goal!",
    );
  }
  return t('screens.savingGoals.details.daysOverdue', {
    count: Math.abs(daysRemaining),
    defaultValue_one: '{{count}} day overdue',
    defaultValue_other: '{{count}} days overdue',
  });
}

interface SavingGoalDetailScreenProps {
  goalId: string;
  onEdit?: (goal: SavingGoalDto) => void;
  onBack?: () => void;
}

export function SavingGoalDetailScreen({
  goalId,
  onEdit,
  onBack,
}: Readonly<SavingGoalDetailScreenProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { savingGoal, isLoading, error } = useSavingGoal(goalId);
  const { accounts } = useAccounts();
  const defaultCurrency = useDefaultCurrency();

  if (error) {
    return (
      <BaseScreen>
        <Alert
          color="red"
          title={t('screens.savingGoals.details.error.title', 'Error')}
        >
          {t(
            'screens.savingGoals.details.error.message',
            'Failed to load saving goal details',
          )}
        </Alert>
      </BaseScreen>
    );
  }

  if (!savingGoal) {
    return (
      <BaseScreen isLoading={isLoading}>
        <div />
      </BaseScreen>
    );
  }

  const {
    currentAmount,
    targetAmount,
    progressPercentage,
    isCompleted,
    isOverdue,
    remainingAmount,
    daysRemaining,
    targetDate,
  } = savingGoal;

  const monthlySavingsNeeded =
    remainingAmount / Math.max(1, (daysRemaining ?? 0) / 30);

  // Get linked account details
  const linkedAccounts = accounts.filter((account) =>
    savingGoal.accounts.includes(account.id),
  );
  const currency = linkedAccounts[0]?.currency ?? defaultCurrency;

  const getProgressColor = () => {
    if (isCompleted) return 'green';
    if (isOverdue) return 'red';
    if (progressPercentage > 75) return 'blue';
    if (progressPercentage > 50) return 'yellow';
    return 'gray';
  };

  const getStatusBadge = () => {
    if (isCompleted)
      return (
        <Badge color="green" size="lg">
          {t('screens.savingGoals.status.completed', 'Completed')}
        </Badge>
      );
    if (isOverdue)
      return (
        <Badge color="red" size="lg">
          {t('screens.savingGoals.status.overdue', 'Overdue')}
        </Badge>
      );
    if (daysRemaining !== null && daysRemaining <= 30)
      return (
        <Badge color="orange" size="lg">
          {t('screens.savingGoals.status.dueSoon', 'Due soon')}
        </Badge>
      );
    return (
      <Badge color="blue" size="lg">
        {t('screens.savingGoals.status.onTrack', 'On track')}
      </Badge>
    );
  };

  return (
    <BaseScreen
      isLoading={isLoading}
      title={savingGoal.name}
      actions={
        <>
          {onBack && (
            <ActionIcon
              variant="subtle"
              size="lg"
              onClick={onBack}
              aria-label={t('common.back', 'Back')}
            >
              <IconArrowLeft size={20} />
            </ActionIcon>
          )}
          {getStatusBadge()}
          {onEdit && (
            <Button
              leftSection={<IconEdit size={16} />}
              onClick={() => onEdit(savingGoal)}
            >
              {t('screens.savingGoals.details.editButton', 'Edit goal')}
            </Button>
          )}
        </>
      }
    >
      <Stack gap="lg">
        {/* Progress Overview */}
        <Card withBorder shadow="sm" radius="lg" p="lg">
          <Stack gap="md">
            <Group justify="space-between">
              <Text size="lg" fw={600}>
                {t(
                  'screens.savingGoals.details.progressOverview',
                  'Progress overview',
                )}
              </Text>
              <Text size="sm" c="dimmed">
                {t(
                  'screens.savingGoals.percentComplete',
                  '{{percentage}} complete',
                  { percentage: formatPercentage(progressPercentage, locale) },
                )}
              </Text>
            </Group>

            <Progress
              aria-label={t('screens.savingGoals.row.progress', 'Progress')}
              value={progressPercentage}
              size="xl"
              color={getProgressColor()}
              striped={!isCompleted}
              animated={!isCompleted}
            />

            <Grid>
              <Grid.Col span={6}>
                <Stack gap="xs">
                  <Group gap="xs">
                    <IconCurrencyDollar size={16} />
                    <Text size="sm" c="dimmed">
                      {t(
                        'screens.savingGoals.details.currentAmount',
                        'Current amount',
                      )}
                    </Text>
                  </Group>
                  <Text size="lg" fw={600}>
                    {Money.fromCurrencyCode({
                      amount: currentAmount,
                      currencyCode: currency,
                    }).format()}
                  </Text>
                </Stack>
              </Grid.Col>

              <Grid.Col span={6}>
                <Stack gap="xs">
                  <Group gap="xs">
                    <IconPigMoney size={16} />
                    <Text size="sm" c="dimmed">
                      {t(
                        'screens.savingGoals.details.targetAmount',
                        'Target amount',
                      )}
                    </Text>
                  </Group>
                  <Text size="lg" fw={600}>
                    {Money.fromCurrencyCode({
                      amount: targetAmount,
                      currencyCode: currency,
                    }).format()}
                  </Text>
                </Stack>
              </Grid.Col>

              <Grid.Col span={6}>
                <Stack gap="xs">
                  <Group gap="xs">
                    <IconCalendar size={16} />
                    <Text size="sm" c="dimmed">
                      {t(
                        'screens.savingGoals.details.targetDate',
                        'Target date',
                      )}
                    </Text>
                  </Group>
                  <Text size="lg" fw={600}>
                    {targetDate
                      ? new Date(targetDate).toLocaleDateString(locale, {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : t('screens.savingGoals.noTargetDate', 'No target date')}
                  </Text>
                </Stack>
              </Grid.Col>

              <Grid.Col span={6}>
                <Stack gap="xs">
                  <Group gap="xs">
                    <IconCurrencyDollar size={16} />
                    <Text size="sm" c="dimmed">
                      {t('screens.savingGoals.details.remaining', 'Remaining')}
                    </Text>
                  </Group>
                  <Text
                    size="lg"
                    fw={600}
                    c={isCompleted ? 'green' : undefined}
                  >
                    {Money.fromCurrencyCode({
                      amount: remainingAmount,
                      currencyCode: currency,
                    }).format()}
                  </Text>
                </Stack>
              </Grid.Col>
            </Grid>
          </Stack>
        </Card>

        {/* Description */}
        {savingGoal.description && (
          <Card withBorder shadow="sm" radius="lg" p="lg">
            <Stack gap="md">
              <Text size="lg" fw={600}>
                {t('screens.savingGoals.details.description', 'Description')}
              </Text>
              <Text>{savingGoal.description}</Text>
            </Stack>
          </Card>
        )}

        {/* Insights */}
        <Card withBorder shadow="sm" radius="lg" p="lg">
          <Stack gap="md">
            <Text size="lg" fw={600}>
              {t('screens.savingGoals.details.insights', 'Insights')}
            </Text>

            {!isCompleted && daysRemaining !== null && daysRemaining > 0 && (
              <Group>
                <IconInfoCircle size={16} />
                <Text size="sm">
                  <Trans
                    i18nKey="screens.savingGoals.details.monthlySavings"
                    defaults="You need to save approximately <amount>{{amount}}</amount> per month to reach your goal."
                    values={{
                      amount: Money.fromCurrencyCode({
                        amount: monthlySavingsNeeded,
                        currencyCode: currency,
                      }).format(),
                    }}
                    components={{ amount: <Text span fw={600} /> }}
                  />
                </Text>
              </Group>
            )}

            {daysRemaining !== null && (
              <Group>
                <IconCalendar size={16} />
                <Text size="sm">
                  {getDaysRemainingText(t, daysRemaining, isCompleted)}
                </Text>
              </Group>
            )}
          </Stack>
        </Card>

        {/* Linked Accounts */}
        <Card withBorder shadow="sm" radius="lg" p="lg">
          <Stack gap="md">
            <Group>
              <IconBuildingBank size={20} />
              <Text size="lg" fw={600}>
                {t(
                  'screens.savingGoals.details.linkedAccounts',
                  'Linked accounts',
                )}
              </Text>
            </Group>

            {linkedAccounts.length > 0 ? (
              <List spacing="sm">
                {linkedAccounts.map((account) => (
                  <List.Item key={account.id}>
                    <Group justify="space-between">
                      <Text>{account.name}</Text>
                      <Text size="sm" c="dimmed">
                        {Money.fromCurrencyCode({
                          amount: account.balance.amount,
                          currencyCode: account.balance.currency,
                        }).format()}
                      </Text>
                    </Group>
                  </List.Item>
                ))}
              </List>
            ) : (
              <Text size="sm" c="dimmed" fs="italic">
                {t(
                  'screens.savingGoals.details.noLinkedAccounts',
                  'No accounts linked to this goal. Link accounts to automatically track your progress.',
                )}
              </Text>
            )}
          </Stack>
        </Card>
      </Stack>
    </BaseScreen>
  );
}
