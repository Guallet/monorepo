import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { Money } from '@guallet/money';
import { sumMoney } from '@/utils/sumMoney';
import { WidgetCard } from './WidgetCard';
import { useWidgetCurrency } from './useWidgetCurrency';
import {
  isCategorisedSpending,
  spendingByCategory,
} from '../../models/transactionBreakdown';
import { useTransactionsWithFilter, useCategories } from '@guallet/api-react';
import {
  Box,
  Center,
  Group,
  Loader,
  Progress,
  Stack,
  Text,
} from '@mantine/core';
import { WidgetEmpty } from './WidgetEmpty';
import { IconCategory } from '@tabler/icons-react';
import { useTheme } from '@guallet/ui-react';

interface ExpenditureByCategoryWidgetProps {
  startDate: string | null;
  endDate: string | null;
}

export function ExpenditureByCategoryWidget({
  startDate,
  endDate,
}: Readonly<ExpenditureByCategoryWidgetProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { transactions, isLoading: transactionsLoading } =
    useTransactionsWithFilter({
      page: 1,
      pageSize: 1000,
      startDate: startDate ? dayjs(startDate).toDate() : null,
      endDate: endDate ? dayjs(endDate).toDate() : null,
    });

  const { categories, isLoading: categoriesLoading } = useCategories();
  const { colors } = useTheme();
  const { currency, picker } = useWidgetCurrency(
    transactions.filter(isCategorisedSpending).map((tx) => tx.currency),
  );

  const isLoading = transactionsLoading || categoriesLoading;

  const categorySpending = spendingByCategory(transactions, currency);

  const topCategories = categorySpending
    .slice(0, 5)
    .map(({ categoryId, amount }) => {
      const category = categories.find((c) => c.id === categoryId);
      return {
        id: categoryId,
        name:
          category?.name ||
          t('components.transactionRow.uncategorised', 'Uncategorised'),
        amount,
        color: category?.colour || colors.accent.primary,
      };
    });

  // Without spending, the currency is the default one, which may not be
  // supported by Money.
  const totalSpending =
    categorySpending.length > 0
      ? sumMoney(
          categorySpending.map(({ amount }) => amount),
          currency,
        ).amount
      : 0;

  const categoryColors = [
    colors.accent.primary,
    colors.accent.aqua,
    colors.support.dark,
    colors.accent.bright,
    colors.accent.secondary,
  ];

  return (
    <WidgetCard
      title={t(
        'screens.dashboard.widgets.expenditureByCategory.title',
        'Spending by category',
      )}
      action={picker}
    >
      {isLoading ? (
        <Center h={200}>
          <Loader size="md" />
        </Center>
      ) : topCategories.length > 0 ? (
        <Stack gap="md">
          <Progress.Root
            size={10}
            radius="xl"
            aria-label={t(
              'screens.dashboard.widgets.expenditureByCategory.share',
              'Share of spending',
            )}
          >
            {topCategories.map((category, index) => (
              <Progress.Section
                key={category.id}
                value={
                  totalSpending > 0
                    ? (category.amount / totalSpending) * 100
                    : 0
                }
                color={categoryColors[index % categoryColors.length]}
              />
            ))}
          </Progress.Root>
          <Stack gap="sm">
            {topCategories.map((category, index) => {
              const percentage =
                totalSpending > 0 ? category.amount / totalSpending : 0;
              return (
                <Group key={category.id} justify="space-between" wrap="nowrap">
                  <Group gap="xs" wrap="nowrap" miw={0}>
                    <Box
                      w={10}
                      h={10}
                      style={{
                        flexShrink: 0,
                        borderRadius: '50%',
                        backgroundColor:
                          categoryColors[index % categoryColors.length],
                      }}
                    />
                    <Text fw={600} size="sm" truncate>
                      {category.name}
                    </Text>
                  </Group>
                  <Group gap="sm" wrap="nowrap">
                    <Text size="xs" c="dimmed" className="gu-money">
                      {new Intl.NumberFormat(locale, {
                        style: 'percent',
                        maximumFractionDigits: 0,
                      }).format(percentage)}
                    </Text>
                    <Text
                      size="sm"
                      fw={600}
                      className="gu-money"
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      {Money.fromCurrencyCode({
                        amount: category.amount,
                        currencyCode: currency,
                      }).format()}
                    </Text>
                  </Group>
                </Group>
              );
            })}
          </Stack>
        </Stack>
      ) : (
        <WidgetEmpty
          icon={<IconCategory size={40} stroke={1.5} />}
          message={t(
            'screens.dashboard.widgets.expenditureByCategory.empty',
            'No categorised spending in this period.',
          )}
        />
      )}
    </WidgetCard>
  );
}
