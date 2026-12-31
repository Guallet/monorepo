import { useAccountCharts } from '@guallet/api-react';
import { Button, Label, useTheme } from '@guallet/luna-mobile';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { formatAccountCurrency } from '../models/account';
import {
  getLastMonths,
  getMonthEndBalances,
  getMonthLabel,
  getMonthlyInOut,
} from '../models/accountTrends';
import { AccountSectionCard } from './AccountSectionCard';

const monthCount = 6;
const note = 'Last 6 months';

interface AccountTrendsProps {
  accountId: string;
  currency: string;
}

/** How the balance moved, and what came in and went out each month. */
export function AccountTrends({
  accountId,
  currency,
}: Readonly<AccountTrendsProps>) {
  const { colors, spacing } = useTheme();
  // Fixed while the screen is open, as the start date is part of the query.
  const [months] = useState(() => getLastMonths(monthCount, new Date()));
  // In UTC, as the API stores the day of a transaction at midnight UTC.
  const [startDate] = useState(
    () => new Date(Date.UTC(months[0].year, months[0].month, 1)),
  );
  const { data, isLoading, refetch } = useAccountCharts(accountId, startDate);
  const balances = getMonthEndBalances(
    months,
    { balanceHistory: data?.balanceHistory ?? [], chart: data?.chart ?? [] },
    currency,
  );
  const inOut = getMonthlyInOut(months, data?.chart ?? []);
  const largestBalance = Math.max(
    ...balances.map(({ balance }) => Math.abs(balance)),
  );
  const largestTotal = Math.max(
    ...inOut.flatMap(({ moneyIn, moneyOut }) => [moneyIn, moneyOut]),
  );
  const format = (amount: number) => formatAccountCurrency(amount, currency);

  let status: ReactNode = null;
  if (isLoading) {
    status = (
      <ActivityIndicator
        accessibilityLabel="Loading the history"
        color={colors.accent.primary}
      />
    );
  } else if (!data) {
    // It failed, or it waits for a connection.
    status = (
      <>
        <Label color={colors.text.secondary} size="sm">
          Couldn’t load the history.
        </Label>
        <Button onClick={() => void refetch()} variant="outline">
          Try again
        </Button>
      </>
    );
  } else if (balances.length === 0) {
    status = (
      <Label color={colors.text.secondary} size="sm">
        No transactions in the last 6 months.
      </Label>
    );
  }
  if (status) {
    return (
      <AccountSectionCard note={note} title="Balance history">
        {status}
      </AccountSectionCard>
    );
  }

  return (
    <>
      <AccountSectionCard note={note} title="Balance history">
        <View style={[styles.chart, { gap: spacing.sm }]}>
          {balances.map((item) => {
            const label = getMonthLabel(item);
            let color = colors.accent.primary;
            if (item.balance < 0) color = colors.status.error;
            return (
              <View
                key={label}
                accessible
                accessibilityLabel={`${label}: ${format(item.balance)}`}
                style={styles.column}
              >
                <Bar color={color} max={largestBalance} value={item.balance} />
                <Label color={colors.text.secondary} size="xs">
                  {label}
                </Label>
              </View>
            );
          })}
        </View>
      </AccountSectionCard>

      <AccountSectionCard note={note} title="Money in and out">
        {inOut.map((item) => {
          const label = getMonthLabel(item);
          return (
            <View
              key={label}
              accessible
              accessibilityLabel={`${label}: ${format(item.moneyIn)} in, ${format(item.moneyOut)} out`}
              style={[styles.row, { gap: spacing.sm }]}
            >
              <Label size="sm" style={styles.month}>
                {label}
              </Label>
              <View style={styles.totals}>
                <Total
                  color={colors.status.success}
                  max={largestTotal}
                  text={format(item.moneyIn)}
                  value={item.moneyIn}
                />
                <Total
                  color={colors.status.error}
                  max={largestTotal}
                  text={format(item.moneyOut)}
                  value={item.moneyOut}
                />
              </View>
            </View>
          );
        })}
        <Label color={colors.text.secondary} size="xs">
          The first bar of each month is money in, the second is money out.
        </Label>
      </AccountSectionCard>
    </>
  );
}

const getShare = (value: number, max: number) =>
  max > 0 ? (Math.abs(value) / max) * 100 : 0;

interface BarProps {
  color: string;
  max: number;
  value: number;
}

function Bar({ color, max, value }: Readonly<BarProps>) {
  const { borderRadius } = useTheme();
  return (
    <View style={styles.track}>
      <View
        style={{
          backgroundColor: color,
          borderRadius: borderRadius.sm,
          height: `${Math.max(2, getShare(value, max))}%`,
        }}
      />
    </View>
  );
}

function Total({
  color,
  max,
  text,
  value,
}: Readonly<BarProps & { text: string }>) {
  const { borderRadius, spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.sm }]}>
      <View style={styles.line}>
        <View
          style={{
            backgroundColor: color,
            borderRadius: borderRadius.sm,
            height: 8,
            width: `${Math.max(1, getShare(value, max))}%`,
          }}
        />
      </View>
      <Label size="xs" style={styles.amount}>
        {text}
      </Label>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row' },
  column: { alignItems: 'center', flex: 1, gap: 6 },
  track: { height: 116, justifyContent: 'flex-end', width: '100%' },
  row: { alignItems: 'center', flexDirection: 'row' },
  month: { minWidth: 40 },
  totals: { flex: 1, gap: 4 },
  line: { flex: 1 },
  amount: { fontVariant: ['tabular-nums'], minWidth: 88, textAlign: 'right' },
});
