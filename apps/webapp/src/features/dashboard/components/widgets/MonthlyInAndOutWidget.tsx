import dayjs from 'dayjs';
import { WidgetEmpty } from './WidgetEmpty';
import { useTranslation } from 'react-i18next';
import { WidgetCard } from './WidgetCard';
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
  const { transactions, isLoading } = useTransactionsWithFilter({
    page: 1,
    pageSize: 1000,
    startDate: startDate ? dayjs(startDate).toDate() : null,
    endDate: endDate ? dayjs(endDate).toDate() : null,
  });

  const monthlyData = transactions.reduce(
    (acc, transaction) => {
      const date = new Date(transaction.date);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const monthLabel = date.toLocaleDateString('en-GB', {
        month: 'short',
        year: '2-digit',
      });

      if (!acc[monthKey]) {
        acc[monthKey] = {
          month: monthLabel,
          income: 0,
          spending: 0,
          date: date,
        };
      }

      if (transaction.amount > 0) {
        acc[monthKey].income += transaction.amount;
      } else {
        acc[monthKey].spending += Math.abs(transaction.amount);
      }

      return acc;
    },
    {} as Record<
      string,
      { month: string; income: number; spending: number; date: Date }
    >,
  );

  const data = Object.values(monthlyData)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(-6)
    .map(({ month, income, spending }) => ({
      month,
      income: Math.round(income),
      spending: Math.round(spending),
    }));

  return (
    <WidgetCard
      title={t(
        'screens.dashboard.widgets.incomeVsSpending.title',
        'Income vs spending',
      )}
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
