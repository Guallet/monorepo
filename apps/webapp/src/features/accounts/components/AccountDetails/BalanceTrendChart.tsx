import { BalanceHistoryPoint } from '@guallet/api-client';
import { useTheme } from '@guallet/ui-react';
import { LineChart } from '@mantine/charts';
import { Card, Center, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';

interface BalanceTrendChartProps {
  balanceHistory: BalanceHistoryPoint[];
  currency: string;
  isLoading?: boolean;
}

function formatDateOnlyLabel(dateOnly: string, locale: string): string {
  const [yearStr, monthStr, dayStr] = dateOnly.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return dateOnly;
  }

  return new Date(year, month - 1, day).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
  });
}

export function BalanceTrendChart({
  balanceHistory,
  currency,
  isLoading,
}: Readonly<BalanceTrendChartProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { spacing } = useTheme();

  const chartData = balanceHistory.map((point) => ({
    date: formatDateOnlyLabel(point.date, locale),
    balance: point.balance,
  }));

  return (
    <Card withBorder shadow="sm" radius="lg" p={{ base: 'md', sm: 'lg' }}>
      <Text fw={600} mb={spacing.sm}>
        {t('feature.accounts.details.balanceTrend.title', 'Balance over time')}
      </Text>

      {!isLoading && chartData.length === 0 ? (
        <Center h={200}>
          <Text c="dimmed">
            {t(
              'feature.accounts.details.balanceTrend.empty',
              'No balance data for this period',
            )}
          </Text>
        </Center>
      ) : (
        <LineChart
          h={200}
          data={chartData}
          dataKey="date"
          unit={` ${currency}`}
          withTooltip
          withDots={false}
          series={[{ name: 'balance', color: 'primary.6', label: currency }]}
          curveType="monotone"
        />
      )}
    </Card>
  );
}
