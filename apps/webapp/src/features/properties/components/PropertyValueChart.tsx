import type { PropertyDto } from '@guallet/api-client';
import { LineChart } from '@mantine/charts';
import { Card, CardProps, Text } from '@mantine/core';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { formatDay } from '../models/propertyDays';
import { toMoney } from '../models/propertyMoney';
import { valueHistory } from '../models/valueHistory';

interface PropertyValueChartProps extends CardProps {
  property: PropertyDto;
}

/** Line of the known values over time. Needs two of them to show. */
export function PropertyValueChart({
  property,
  ...props
}: Readonly<PropertyValueChartProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const history = valueHistory(property);
  if (history.length < 2) return null;

  const { currency } = property.currentValue;
  const compactAmount = new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  });
  const formatTime = (time: number) =>
    formatDay(dayjs(time).format('YYYY-MM-DD'), locale);

  return (
    <Card p={{ base: 'md', sm: 'lg' }} {...props}>
      <Text fw={600} mb="md">
        {t('feature.properties.chart.title', 'Value over time')}
      </Text>
      <LineChart
        h={220}
        data={history}
        dataKey="time"
        series={[
          {
            name: 'value',
            color: 'primary.6',
            label: t('feature.properties.chart.value', 'Value'),
          },
        ]}
        curveType="linear"
        valueFormatter={(amount) => toMoney({ amount, currency }).format()}
        xAxisProps={{
          type: 'number',
          scale: 'time',
          domain: ['dataMin', 'dataMax'],
          tickFormatter: (time: number) =>
            dayjs(time)
              .toDate()
              .toLocaleDateString(locale, { month: 'short', year: 'numeric' }),
        }}
        yAxisProps={{
          width: 48,
          domain: ['auto', 'auto'],
          tickFormatter: (amount: number) => compactAmount.format(amount),
        }}
        tooltipProps={{
          labelFormatter: (time) => formatTime(Number(time)),
        }}
      />
    </Card>
  );
}
