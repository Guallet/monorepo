import { BudgetDto } from '@guallet/api-client';
import { useTheme } from '@guallet/ui-react';
import {
  Box,
  Card,
  Divider,
  Group,
  Progress,
  SimpleGrid,
  Stack,
  Text,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { getBudgetTotals } from '../models/budgetTotals';

interface BudgetListHeaderProps {
  budgets: BudgetDto[];
}

export function BudgetListHeader({ budgets }: Readonly<BudgetListHeaderProps>) {
  const { colors, spacing } = useTheme();
  const { t } = useTranslation();

  const defaultCurrency = useDefaultCurrency();
  const totals = getBudgetTotals(budgets, defaultCurrency);
  const hasSingleCurrency = totals.length === 1;

  const getProgressColor = (percent: number): string => {
    if (percent >= 100) return colors.status.error;
    if (percent >= 80) return colors.status.warning;
    return colors.support.primary;
  };

  const budgetCount = t('screens.budgets.header.budgetCount', {
    count: budgets.length,
    defaultValue_one: '{{count}} budget',
    defaultValue_other: '{{count}} budgets',
  });

  return (
    <Card withBorder shadow="sm" radius="lg" padding="lg">
      {/* Eyebrow label */}
      <Text
        size="xs"
        fw={600}
        tt="uppercase"
        c="dimmed"
        style={{ letterSpacing: '0.04em' }}
        mb={spacing.sm}
      >
        {t('screens.budgets.header.title', 'Budget overview')}
      </Text>

      {!hasSingleCurrency && (
        <Text size="xs" c="dimmed" mb={spacing.sm}>
          {budgetCount}
        </Text>
      )}

      <Stack gap="xl">
        {totals.map(({ currency, budgeted, spent, remaining, percent }) => {
          const progressColor = getProgressColor(percent);
          return (
            <Box key={currency}>
              {/* Overall progress bar */}
              <Progress
                aria-label={t(
                  'screens.budgets.header.spentLabel',
                  'Budget spent',
                )}
                value={Math.min(percent, 100)}
                size="md"
                radius="xl"
                color={progressColor}
                mb={spacing.xs}
              />

              <Group justify="space-between" mb={spacing.md}>
                <Text size="xs" c="dimmed">
                  {hasSingleCurrency ? budgetCount : currency}
                </Text>
                <Text
                  size="xs"
                  fw={500}
                  style={{
                    color: progressColor,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {Math.min(percent, 100).toFixed(0)}%{' '}
                  {t('screens.budgets.header.used', 'used')}
                </Text>
              </Group>

              <Divider mb={spacing.md} />

              {/* Three stat columns */}
              <SimpleGrid cols={3}>
                <Stack gap={2}>
                  <Text size="xs" c="dimmed">
                    {t('screens.budgets.header.budgeted', 'Budgeted')}
                  </Text>
                  <Text fw={700} style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {budgeted.format()}
                  </Text>
                </Stack>

                <Stack gap={2} align="center">
                  <Text size="xs" c="dimmed">
                    {t('screens.budgets.header.spent', 'Spent')}
                  </Text>
                  <Text
                    fw={700}
                    style={{
                      fontVariantNumeric: 'tabular-nums',
                      color: colors.status.error,
                    }}
                  >
                    {spent.format()}
                  </Text>
                </Stack>

                <Stack gap={2} align="flex-end">
                  <Text size="xs" c="dimmed">
                    {t('screens.budgets.header.remaining', 'Remaining')}
                  </Text>
                  <Text
                    fw={700}
                    style={{
                      fontVariantNumeric: 'tabular-nums',
                      color: remaining.isNegative()
                        ? colors.status.error
                        : colors.support.primary,
                    }}
                  >
                    {remaining.abs().format()}
                  </Text>
                </Stack>
              </SimpleGrid>
            </Box>
          );
        })}
      </Stack>
    </Card>
  );
}
