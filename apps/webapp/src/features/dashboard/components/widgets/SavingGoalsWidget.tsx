import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { useSavingGoals, useAccounts } from '@guallet/api-react';
import { WidgetCard } from './WidgetCard';
import { Money } from '@guallet/money';
import { Center, Group, Loader, Progress, Stack, Text } from '@mantine/core';
import { IconPigMoney } from '@tabler/icons-react';
import { WidgetEmpty } from './WidgetEmpty';
import { useRouter } from '@tanstack/react-router';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { isSameCurrency, sumMoney } from '@/utils/sumMoney';

const MAX_ITEMS = 5;

export function SavingGoalsWidget() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { savingGoals, isLoading: goalsLoading } = useSavingGoals();
  const { accounts, isLoading: accountsLoading } = useAccounts();
  const router = useRouter();
  const defaultCurrency = useDefaultCurrency();

  const isLoading = goalsLoading || accountsLoading;

  const goalsWithProgress = savingGoals
    .map((goal) => {
      const goalAccounts = accounts.filter((acc) =>
        goal.accounts.includes(acc.id),
      );

      const currency = goalAccounts[0]?.currency || defaultCurrency;

      // Older goals can have accounts in other currencies, which can't be
      // added without conversion.
      const currentAmount = sumMoney(
        goalAccounts
          .filter((acc) => isSameCurrency(acc.currency, currency))
          .map((acc) => Number(acc.balance.amount)),
        currency,
      ).amount;

      return {
        ...goal,
        currentAmount,
        progressPercentage: Math.min(goal.progressPercentage, 100),
        currency,
      };
    })
    .sort((a, b) => {
      const aPriority = a.priority ?? 3;
      const bPriority = b.priority ?? 3;
      if (aPriority !== bPriority) return aPriority - bPriority;
      if (a.isCompleted !== b.isCompleted) return b.isCompleted ? -1 : 1;
      return b.progressPercentage - a.progressPercentage;
    });

  const remaining = goalsWithProgress.length - MAX_ITEMS;
  const displayGoals = goalsWithProgress.slice(0, MAX_ITEMS);

  return (
    <WidgetCard
      title={t('screens.dashboard.widgets.savingGoals.title', 'Saving goals')}
      viewAll={{
        label: t('screens.dashboard.widgets.viewAll', 'View all'),
        onClick: () => router.navigate({ to: '/saving-goals' }),
      }}
    >
      {isLoading ? (
        <Center h={150}>
          <Loader size="md" />
        </Center>
      ) : displayGoals.length > 0 ? (
        <Stack gap="md">
          {displayGoals.map((goal) => {
            const isComplete = goal.progressPercentage >= 100;
            return (
              <Stack key={goal.id} gap={6}>
                <Group justify="space-between" wrap="nowrap">
                  <Text fw={600} size="sm" truncate>
                    {goal.name}
                  </Text>
                  <Text
                    size="xs"
                    fw={600}
                    className="gu-money"
                    c={isComplete ? 'green.8' : 'dimmed'}
                  >
                    {new Intl.NumberFormat(locale, {
                      style: 'percent',
                      maximumFractionDigits: 0,
                    }).format(goal.progressPercentage / 100)}
                  </Text>
                </Group>
                <Progress
                  value={goal.progressPercentage}
                  color={isComplete ? 'green.7' : 'primary'}
                  size={6}
                  radius="xl"
                  aria-label={goal.name}
                />
                <Text size="xs" c="dimmed" className="gu-money">
                  {t(
                    'screens.dashboard.widgets.savingGoals.progress',
                    '{{current}} of {{target}}',
                    {
                      current: Money.fromCurrencyCode({
                        currencyCode: goal.currency,
                        amount: goal.currentAmount,
                      }).format(),
                      target: Money.fromCurrencyCode({
                        currencyCode: goal.currency,
                        amount: Number(goal.targetAmount),
                      }).format(),
                    },
                  )}
                </Text>
              </Stack>
            );
          })}
          {remaining > 0 && (
            <Text size="xs" c="dimmed">
              {t('screens.dashboard.widgets.savingGoals.more', {
                count: remaining,
                defaultValue_one: '{{count}} more goal',
                defaultValue_other: '{{count}} more goals',
              })}
            </Text>
          )}
        </Stack>
      ) : (
        <WidgetEmpty
          icon={<IconPigMoney size={40} stroke={1.5} />}
          message={t(
            'screens.dashboard.widgets.savingGoals.empty',
            'No saving goals yet.',
          )}
        />
      )}
    </WidgetCard>
  );
}
