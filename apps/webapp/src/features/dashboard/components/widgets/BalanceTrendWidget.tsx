import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { WidgetCard } from './WidgetCard';
import { useTransactionsWithFilter } from '@guallet/api-react';
import { Loader, Center } from '@mantine/core';
import { IconChartLine } from '@tabler/icons-react';
import { AreaChart } from '@mantine/charts';
import { useMemo } from 'react';
import { Money } from '@guallet/money';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { WidgetEmpty } from './WidgetEmpty';

interface BalanceTrendWidgetProps {
  startDate: string | null;
  endDate: string | null;
}

export function BalanceTrendWidget({
  startDate,
  endDate,
}: Readonly<BalanceTrendWidgetProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const currency = useDefaultCurrency();
  const { transactions, isLoading } = useTransactionsWithFilter({
    page: 1,
    pageSize: 1000,
    startDate: startDate ? dayjs(startDate).toDate() : null,
    endDate: endDate ? dayjs(endDate).toDate() : null,
  });

  const sampledData = useMemo(() => {
    // Amounts in other currencies cannot be added without conversion, and
    // the tooltip shows the default currency.
    const sortedTransactions = transactions
      .filter((transaction) => transaction.currency === currency)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const balanceData = sortedTransactions.reduce<
      Array<{ date: string; balance: number }>
    >((acc, transaction) => {
      const previousBalance = acc.at(-1)?.balance ?? 0;
      acc.push({
        date: new Date(transaction.date).toLocaleDateString(locale, {
          day: '2-digit',
          month: 'short',
        }),
        balance: previousBalance + transaction.amount,
      });
      return acc;
    }, []);

    const aggregatedData = balanceData.reduce(
      (acc, item) => {
        const existing = acc.find((d) => d.date === item.date);
        if (existing) {
          existing.balance = item.balance;
        } else {
          acc.push(item);
        }
        return acc;
      },
      [] as typeof balanceData,
    );

    const sampled =
      aggregatedData.length > 30
        ? aggregatedData.filter(
            (_, index) =>
              index === 0 ||
              index === aggregatedData.length - 1 ||
              index % Math.ceil(aggregatedData.length / 30) === 0,
          )
        : aggregatedData;

    return sampled;
  }, [transactions, currency, locale]);

  if (isLoading) {
    return (
      <WidgetCard
        title={t(
          'screens.dashboard.widgets.balanceTrend.title',
          'Balance trend',
        )}
      >
        <Center h={260}>
          <Loader size="md" />
        </Center>
      </WidgetCard>
    );
  }

  const chartContent =
    sampledData.length > 0 ? (
      <AreaChart
        h={260}
        data={sampledData}
        dataKey="date"
        series={[
          {
            name: 'balance',
            color: 'primary.6',
            label: t(
              'screens.dashboard.widgets.balanceTrend.series',
              'Balance',
            ),
          },
        ]}
        curveType="monotone"
        connectNulls
        strokeWidth={2.5}
        fillOpacity={0.12}
        withGradient={false}
        withDots={false}
        gridAxis="y"
        strokeDasharray="4 4"
        tickLine="none"
        withLegend={false}
        withTooltip
        tooltipAnimationDuration={200}
        yAxisProps={{
          domain: ['dataMin - 100', 'dataMax + 100'],
          // Whole units keep the axis short; the tooltip shows the full amount.
          tickFormatter: (value: number) =>
            new Intl.NumberFormat(locale, {
              maximumFractionDigits: 0,
            }).format(value),
        }}
        valueFormatter={(value) =>
          Money.fromCurrencyCode({
            amount: value,
            currencyCode: currency,
          }).format()
        }
      />
    ) : (
      <WidgetEmpty
        icon={<IconChartLine size={40} stroke={1.5} />}
        message={t(
          'screens.dashboard.widgets.noData',
          'No transaction data available.',
        )}
        height={260}
      />
    );

  return (
    <WidgetCard
      title={t('screens.dashboard.widgets.balanceTrend.title', 'Balance trend')}
    >
      {chartContent}
    </WidgetCard>
  );
}
