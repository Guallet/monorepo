import { useBudget } from '@guallet/api-react';
import { CategoryIcon } from '@guallet/luna/icons';
import { getPressableProps, useTheme } from '@guallet/ui-react';
import {
  Box,
  Card,
  Group,
  Progress,
  Skeleton,
  Stack,
  Text,
} from '@mantine/core';
import { IconWallet } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { getBudgetProgress } from '../models/budgetProgress';

interface BudgetCardProps {
  budgetId: string;
  onClick?: () => void;
  month?: number;
  year?: number;
}

function spendingColor(
  percent: number,
  colors: ReturnType<typeof useTheme>['colors'],
): string {
  if (percent >= 100) return colors.status.error;
  if (percent >= 80) return colors.status.warning;
  return colors.support.primary;
}

export function BudgetCard({
  budgetId,
  onClick,
  month,
  year,
}: Readonly<BudgetCardProps>) {
  const { budget } = useBudget(
    budgetId,
    month !== undefined && year !== undefined ? { month, year } : undefined,
  );
  const { colors, spacing } = useTheme();
  const { t } = useTranslation();

  if (!budget) {
    return <Skeleton radius="lg" height={110} />;
  }

  const { budgeted, spent, remaining, percent } = getBudgetProgress(budget);
  const isOverBudget = percent >= 100;
  const progressColor = spendingColor(percent, colors);

  const statusLabel = isOverBudget
    ? t('screens.budgets.card.overBudget', 'over budget')
    : t('screens.budgets.card.remaining', 'left');

  return (
    <Card
      withBorder
      shadow="sm"
      radius="lg"
      padding="lg"
      style={onClick ? { cursor: 'pointer' } : undefined}
      {...(onClick && getPressableProps(onClick))}
    >
      {/* Header row: icon + name + remaining amount */}
      <Group mb={spacing.sm} align="flex-start" wrap="nowrap">
        {/* Budget icon chip */}
        <Box
          style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            backgroundColor: budget.colour ?? colors.accent.primary,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {budget.icon ? (
            <CategoryIcon
              name={budget.icon}
              color="#ffffff"
              size={20}
              strokeWidth={1.5}
            />
          ) : (
            <IconWallet size={20} color="#ffffff" strokeWidth={1.5} />
          )}
        </Box>

        {/* Name */}
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Text fw={600} truncate>
            {budget.name}
          </Text>
          {budget.categories.length > 0 && (
            <Text size="xs" c="dimmed">
              {t('screens.budgets.card.categoryCount', {
                count: budget.categories.length,
                defaultValue_one: '{{count}} category',
                defaultValue_other: '{{count}} categories',
              })}
            </Text>
          )}
        </Stack>

        {/* Remaining / over */}
        <Stack gap={2} align="flex-end" style={{ flexShrink: 0 }}>
          <Text
            fw={700}
            style={{
              fontVariantNumeric: 'tabular-nums',
              color: progressColor,
            }}
          >
            {remaining.abs().format()}
          </Text>
          <Text size="xs" c="dimmed">
            {statusLabel}
          </Text>
        </Stack>
      </Group>

      {/* Progress bar */}
      <Progress
        aria-label={budget.name}
        value={Math.min(percent, 100)}
        size="sm"
        radius="xl"
        color={progressColor}
        mb={spacing.xs}
      />

      {/* Footer row: spent / budget · percentage */}
      <Group justify="space-between">
        <Text
          size="xs"
          c="dimmed"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {t('screens.budgets.card.spentOf', '{{spent}} of {{budget}} spent', {
            spent: spent.format(),
            budget: budgeted.format(),
          })}
        </Text>
        <Text
          size="xs"
          fw={500}
          style={{
            fontVariantNumeric: 'tabular-nums',
            color: progressColor,
          }}
        >
          {Math.min(percent, 100).toFixed(0)}%
        </Text>
      </Group>
    </Card>
  );
}
