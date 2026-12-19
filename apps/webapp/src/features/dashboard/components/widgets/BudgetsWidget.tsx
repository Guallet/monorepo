import { useTranslation } from 'react-i18next';
import { useBudgets } from '@guallet/api-react';
import { WidgetCard } from './WidgetCard';
import { WidgetEmpty } from './WidgetEmpty';
import { Center, Group, Loader, Progress, Stack, Text } from '@mantine/core';
import { IconChartFunnel } from '@tabler/icons-react';
import { useRouter } from '@tanstack/react-router';
import { Money } from '@guallet/money';

const MAX_ITEMS = 5;

export function BudgetsWidget() {
  const { t } = useTranslation();
  const { budgets, isLoading } = useBudgets();
  const router = useRouter();

  const sortedBudgets = (budgets ?? [])
    .map((budget) => {
      const spent = Number(budget.spent ?? 0);
      const total = Number(budget.amount ?? 0);
      const usage = total > 0 ? (spent / total) * 100 : 0;
      return {
        ...budget,
        spent,
        total,
        usage,
        isOverBudget: usage > 100,
        isNearLimit: usage > 90 && usage <= 100,
      };
    })
    .sort((a, b) => b.usage - a.usage);

  const displayBudgets = sortedBudgets.slice(0, MAX_ITEMS);
  const format = (amount: number, currencyCode: string) =>
    Money.fromCurrencyCode({ amount, currencyCode }).format();

  return (
    <WidgetCard
      title={t('screens.dashboard.widgets.budgets.title', 'Budgets')}
      viewAll={{
        label: t('screens.dashboard.widgets.viewAll', 'View all'),
        onClick: () => router.navigate({ to: '/budgets' }),
      }}
    >
      {isLoading ? (
        <Center h={160}>
          <Loader size="md" />
        </Center>
      ) : displayBudgets.length > 0 ? (
        <Stack gap="md">
          {displayBudgets.map((budget) => (
            <Stack key={budget.id} gap={6}>
              <Group justify="space-between" wrap="nowrap" gap="sm">
                <Text size="sm" fw={500} truncate>
                  {budget.name}
                </Text>
                <Text
                  size="sm"
                  style={{
                    fontVariantNumeric: 'tabular-nums',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Text
                    span
                    fw={600}
                    c={budget.isOverBudget ? 'error.6' : undefined}
                  >
                    {format(budget.spent, budget.currency)}
                  </Text>
                  <Text span c="dimmed">
                    {' / '}
                    {format(budget.total, budget.currency)}
                  </Text>
                </Text>
              </Group>
              <Progress
                value={Math.min(budget.usage, 100)}
                color={
                  budget.isOverBudget
                    ? 'error'
                    : budget.isNearLimit
                      ? 'orange'
                      : 'primary'
                }
                size="sm"
                radius="xl"
                aria-label={t(
                  'screens.dashboard.widgets.budgets.usage',
                  '{{name}}: {{percent}}% used',
                  { name: budget.name, percent: Math.round(budget.usage) },
                )}
              />
            </Stack>
          ))}
          {sortedBudgets.length > MAX_ITEMS && (
            <Text size="xs" c="dimmed">
              {t('screens.dashboard.widgets.budgets.more', {
                count: sortedBudgets.length - MAX_ITEMS,
                defaultValue_one: '{{count}} more budget',
                defaultValue_other: '{{count}} more budgets',
              })}
            </Text>
          )}
        </Stack>
      ) : (
        <WidgetEmpty
          icon={<IconChartFunnel size={40} stroke={1.5} />}
          message={t(
            'screens.dashboard.widgets.budgets.empty',
            'No budgets found.',
          )}
        />
      )}
    </WidgetCard>
  );
}
