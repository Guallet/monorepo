import dayjs from 'dayjs';
import { WidgetEmpty } from './WidgetEmpty';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { WidgetCard } from './WidgetCard';
import { useWidgetCurrency } from './useWidgetCurrency';
import { monthlyInAndOut } from '../../models/transactionBreakdown';
import { useTransactionsWithFilter } from '@guallet/api-react';
import { Loader, Center } from '@mantine/core';
import { IconChartBar } from '@tabler/icons-react';
import { BarChart } from '@mantine/charts';

interface MonthlyInAndOutWidgetProps {
  startDate: string | null;
  endDate: string | null;
}

export function MonthlyInAndOutWidget({
  startDate,
  endDate,
}: Readonly<MonthlyInAndOutWidgetProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { transactions, isLoading } = useTransactionsWithFilter({
    page: 1,
    pageSize: 1000,
    startDate: startDate ? dayjs(startDate).toDate() : null,
    endDate: endDate ? dayjs(endDate).toDate() : null,
  });

  const { currency, picker } = useWidgetCurrency(
    transactions.map((transaction) => transaction.currency),
  );

  const data = monthlyInAndOut(transactions, currency)
    .slice(-6)
    .map(({ date, income, spending }) => ({
      month: date.toLocaleDateString(locale, {
        month: 'short',
        year: '2-digit',
      }),
      income: Math.round(income),
      spending: Math.round(spending),
    }));

  return (
    <WidgetCard
      title={t(
        'screens.dashboard.widgets.incomeVsSpending.title',
        'Income vs spending',
      )}
      action={picker}
    >
      {isLoading ? (
        <Center h={260}>
          <Loader size="md" />
        </Center>
      ) : data.length > 0 ? (
        <BarChart
          h={260}
          maxBarWidth={40}
          data={data}
          dataKey="month"
          series={[
            {
              name: 'income',
              label: t(
                'screens.dashboard.widgets.incomeVsSpending.income',
                'Income',
              ),
              color: 'green.7',
            },
            {
              name: 'spending',
              label: t(
                'screens.dashboard.widgets.incomeVsSpending.spending',
                'Spending',
              ),
              color: 'error.6',
            },
          ]}
          tickLine="none"
          gridAxis="y"
          strokeDasharray="4 4"
          withLegend
          legendProps={{
            verticalAlign: 'top',
            height: 40,
          }}
          tooltipAnimationDuration={200}
          barProps={{ radius: [4, 4, 0, 0] }}
        />
      ) : (
        <WidgetEmpty
          icon={<IconChartBar size={40} stroke={1.5} />}
          message={t(
            'screens.dashboard.widgets.noData',
            'No transaction data available.',
          )}
        />
      )}
    </WidgetCard>
  );
}
