import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import { formatPreferenceDate } from '@/utils/formatPreferenceDate';
import { sumAmounts } from '@/utils/sumAmounts';
import { useCategories, useTransactionTotals } from '@guallet/api-react';
import { useTheme } from '@guallet/luna-mobile';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { usePeriodTransactions } from '../hooks/usePeriodTransactions';
import type { Period } from '../models/period';
import {
  balanceTrend,
  isCategorisedSpending,
  monthlyInAndOut,
  spendingByCategory,
  type MonthInAndOut,
  type TrendPoint,
} from '../models/periodBreakdown';
import { sortByCurrency } from '../utils/currencyTotals';
import {
  DashboardWidget,
  formatWidgetAmount,
  useWidgetCurrency,
  WidgetBar,
  WidgetRow,
  WidgetText,
} from './WidgetUi';

type PeriodWidgetProps = Readonly<{ period: Period }>;

const MAX_CATEGORIES = 5;

/** Money coming in has a plus sign and money going out a minus one. */
function formatSigned(amount: number, currency: string): string {
  let sign = '';
  if (amount > 0) sign = '+';
  if (amount < 0) sign = '−';
  return sign + formatWidgetAmount(Math.abs(amount), currency);
}

function useOpenTransactions() {
  const router = useRouter();
  return () => router.navigate('/(protected)/(tabs)/transactions');
}

export function IncomeAndSpendingWidget({ period }: PeriodWidgetProps) {
  const { colors } = useTheme();
  const { defaultCurrency } = useMobileUserPreferences();
  const openTransactions = useOpenTransactions();
  const { startDate, endDate } = period;
  const query = useTransactionTotals({ startDate, endDate });

  return (
    <DashboardWidget
      emptyMessage="No transactions in this period."
      isEmpty={query.totals.length === 0}
      onViewAll={openTransactions}
      queries={[query]}
      title="Income and spending"
    >
      {sortByCurrency(query.totals, defaultCurrency).map(
        ({ currency, income, spending }) => (
          <View key={currency}>
            <WidgetRow
              amount={formatSigned(income, currency)}
              amountColor={colors.status.success}
              label="Income"
            />
            <WidgetRow
              amount={formatSigned(-spending, currency)}
              amountColor={colors.status.error}
              label="Spending"
            />
          </View>
        ),
      )}
    </DashboardWidget>
  );
}

export function BalanceTrendWidget({ period }: PeriodWidgetProps) {
  const { dateFormat } = useMobileUserPreferences();
  const { colors, typography } = useTheme();
  const openTransactions = useOpenTransactions();
  const query = usePeriodTransactions(period);
  const { currency, picker } = useWidgetCurrency(
    'balance trend',
    query.transactions,
  );
  const points = balanceTrend(query.transactions, currency, period);
  const change = points.at(-1)?.balance ?? 0;
  const start = formatPreferenceDate(period.startDate, dateFormat);
  const end = formatPreferenceDate(period.endDate, dateFormat);
  let changeColor = colors.text.primary;
  if (change > 0) changeColor = colors.status.success;
  if (change < 0) changeColor = colors.status.error;

  return (
    <DashboardWidget
      emptyMessage="No transactions in this period."
      isEmpty={query.transactions.length === 0}
      note={query.note}
      onViewAll={openTransactions}
      queries={[query]}
      title="Balance trend"
    >
      <View
        accessible
        accessibilityLabel={`Your balance changed by ${formatSigned(change, currency)} between ${start} and ${end}`}
      >
        <Text
          style={{
            color: changeColor,
            fontSize: typography.sizes.xl,
            fontVariant: ['tabular-nums'],
            fontWeight: '700',
          }}
        >
          {formatSigned(change, currency)}
        </Text>
        <TrendChart points={points} />
        <View style={styles.spread}>
          <WidgetText secondary>{start}</WidgetText>
          <WidgetText secondary>{end}</WidgetText>
        </View>
      </View>
      {picker}
    </DashboardWidget>
  );
}

const CHART_SIZE = 100;

function TrendChart({ points }: Readonly<{ points: TrendPoint[] }>) {
  const { colors } = useTheme();
  const balances = points.map(({ balance }) => balance);
  const lowest = Math.min(...balances);
  const range = Math.max(...balances) - lowest || 1;
  const height = (balance: number) =>
    CHART_SIZE - ((balance - lowest) / range) * CHART_SIZE;

  // The balance stays the same until the day of the next transaction.
  let line = `M0 ${height(0)}`;
  for (const { position, balance } of points) {
    line += ` H${position * CHART_SIZE} V${height(balance)}`;
  }

  return (
    <Svg
      height={120}
      preserveAspectRatio="none"
      viewBox={`0 -2 ${CHART_SIZE} ${CHART_SIZE + 4}`}
      width="100%"
    >
      <Path
        d={`${line} V${CHART_SIZE} H0 Z`}
        fill={colors.accent.primary}
        fillOpacity={0.12}
      />
      <Path
        d={line}
        fill="none"
        stroke={colors.accent.primary}
        strokeWidth={2.5}
        vectorEffect="non-scaling-stroke"
      />
    </Svg>
  );
}

export function MonthlyInAndOutWidget({ period }: PeriodWidgetProps) {
  const { spacing } = useTheme();
  const openTransactions = useOpenTransactions();
  const query = usePeriodTransactions(period);
  const { currency, picker } = useWidgetCurrency(
    'monthly in and out',
    query.transactions,
  );
  const months = monthlyInAndOut(query.transactions, currency);
  const largest = Math.max(
    ...months.flatMap(({ income, spending }) => [income, spending]),
  );

  return (
    <DashboardWidget
      emptyMessage="No transactions in this period."
      isEmpty={months.length === 0}
      note={query.note}
      onViewAll={openTransactions}
      queries={[query]}
      title="Monthly in and out"
    >
      <View style={{ gap: spacing.md }}>
        {months.map((item) => (
          <MonthRow
            key={item.month.getTime()}
            currency={currency}
            item={item}
            largest={largest}
          />
        ))}
      </View>
      {picker}
    </DashboardWidget>
  );
}

function MonthRow({
  item: { month, income, spending },
  currency,
  largest,
}: Readonly<{ item: MonthInAndOut; currency: string; largest: number }>) {
  const { colors, spacing, typography } = useTheme();
  const { languageTag } = useMobileUserPreferences();
  const label = new Intl.DateTimeFormat(languageTag, {
    month: 'short',
    year: 'numeric',
  }).format(month);
  const incomeText = formatSigned(income, currency);
  const spendingText = formatSigned(-spending, currency);
  const amountStyle = {
    fontSize: typography.sizes.sm,
    fontVariant: ['tabular-nums' as const],
    fontWeight: '600' as const,
  };

  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${incomeText} in, ${spendingText} out`}
      style={{ gap: spacing.xs }}
    >
      <WidgetText secondary>{label}</WidgetText>
      <WidgetBar
        color={colors.status.success}
        value={largest > 0 ? income / largest : 0}
      />
      <WidgetBar
        color={colors.status.error}
        value={largest > 0 ? spending / largest : 0}
      />
      <View style={styles.spread}>
        <Text style={[amountStyle, { color: colors.status.success }]}>
          {incomeText}
        </Text>
        <Text style={[amountStyle, { color: colors.status.error }]}>
          {spendingText}
        </Text>
      </View>
    </View>
  );
}

export function SpendingByCategoryWidget({ period }: PeriodWidgetProps) {
  const { colors } = useTheme();
  const openTransactions = useOpenTransactions();
  const query = usePeriodTransactions(period);
  const categoriesQuery = useCategories();
  const { currency, picker } = useWidgetCurrency(
    'spending by category',
    query.transactions.filter(isCategorisedSpending),
  );
  const spending = spendingByCategory(query.transactions, currency);
  const total = sumAmounts(
    spending.map(({ amount }) => amount),
    currency,
  );

  return (
    <DashboardWidget
      emptyMessage="No categorised spending in this period."
      isEmpty={spending.length === 0}
      note={query.note}
      onViewAll={openTransactions}
      queries={[query, categoriesQuery]}
      title="Spending by category"
    >
      {spending.slice(0, MAX_CATEGORIES).map(({ categoryId, amount }) => {
        const category = categoriesQuery.categories.find(
          ({ id }) => id === categoryId,
        );
        const share = amount / total;
        return (
          <WidgetRow
            key={categoryId}
            amount={formatWidgetAmount(amount, currency)}
            detail={`${Math.round(share * 100)}%`}
            label={category?.name ?? 'Unknown category'}
            progress={{
              color: category?.colour || colors.accent.primary,
              value: share,
            }}
          />
        );
      })}
      {picker}
    </DashboardWidget>
  );
}

const styles = StyleSheet.create({
  spread: { flexDirection: 'row', justifyContent: 'space-between' },
});
