import type { MoneyFormatOptions } from '@guallet/money';
import { formatMoney } from '@/utils/formatMoney';
import { sumAmounts } from '@/utils/sumAmounts';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAccounts, useTransactionTotals } from '@guallet/api-react';
import { useTheme } from '@guallet/luna-mobile';
import { useOwnedPropertyValues } from '@/features/properties/useOwnedPropertyValues';
import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import type { Period } from '../models/period';
import { groupBalancesByCurrency } from '../utils/currencyTotals';

function formatCurrency(
  amount: number,
  currency: string,
  options?: MoneyFormatOptions,
): string {
  return formatMoney(amount, currency, {
    locale: 'en-GB',
    useSymbol: false,
    ...options,
  });
}

export function WealthCard({ period }: Readonly<{ period: Period }>) {
  const { colors, borderRadius, spacing, typography } = useTheme();
  const { defaultCurrency } = useMobileUserPreferences();
  const {
    data: loadedAccounts,
    accounts,
    isLoading: accountsLoading,
  } = useAccounts();
  const {
    propertyValues,
    isLoading: propertiesLoading,
    mayBeIncomplete,
  } = useOwnedPropertyValues();

  const { totals } = useTransactionTotals({
    startDate: period.startDate,
    endDate: period.endDate,
  });

  const balances = useMemo(
    () =>
      groupBalancesByCurrency(
        [...accounts, ...propertyValues.map((balance) => ({ balance }))],
        defaultCurrency,
      ),
    [accounts, propertyValues, defaultCurrency],
  );
  let netCashflow: number | null = null;
  if (
    balances.length === 1 &&
    totals.length === 1 &&
    balances[0].currency === totals[0].currency
  ) {
    netCashflow = sumAmounts(
      [totals[0].income, -totals[0].spending],
      totals[0].currency,
    );
  }

  // The total needs both.
  if (accountsLoading || propertiesLoading) {
    return (
      <View
        style={[
          styles.skeleton,
          {
            borderRadius: borderRadius.lg,
            backgroundColor: colors.surface.background.secondary,
          },
        ]}
      />
    );
  }

  const cardStyle = [
    styles.card,
    {
      backgroundColor: colors.accent.primary,
      borderRadius: borderRadius.lg,
      padding: spacing.lg,
    },
  ];

  // Failed, or not requested because the phone is offline. The properties alone
  // would look like the total, without the mortgages.
  if (!loadedAccounts) {
    return (
      <View style={cardStyle}>
        <Text
          style={{
            color: colors.button.onPrimary.default,
            fontSize: typography.sizes.sm,
          }}
        >
          Couldn’t load your accounts, so your total can’t be shown.
        </Text>
      </View>
    );
  }

  let direction = '↑ +';
  if ((netCashflow ?? 0) < 0) direction = '↓ ';

  return (
    <View style={cardStyle}>
      <Text
        style={[
          styles.label,
          {
            color: colors.button.onPrimaryMuted.default,
            fontSize: typography.sizes.xs,
          },
        ]}
      >
        {balances.length === 1 ? 'TOTAL WEALTH' : 'BALANCES BY CURRENCY'}
      </Text>

      {balances.map(({ currency, amount }) => (
        <Text
          key={currency}
          style={[
            styles.amount,
            {
              color: colors.button.onPrimary.default,
              fontSize: typography.sizes.xxl,
            },
          ]}
        >
          {formatCurrency(amount, currency)}
        </Text>
      ))}

      {mayBeIncomplete && (
        <Text
          style={{
            color: colors.button.onPrimaryMuted.default,
            fontSize: typography.sizes.xs,
          }}
        >
          Couldn’t load your properties, so they may be missing here.
        </Text>
      )}

      {netCashflow !== null && (
        <Text
          style={[
            styles.delta,
            {
              color: colors.button.onPrimaryMuted.default,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {direction}
          {formatCurrency(netCashflow, balances[0].currency)}
          {` net cashflow · ${period.label}`}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    height: 180,
  },
  card: {
    gap: 4,
  },
  label: {
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  amount: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  delta: {
    marginTop: 2,
  },
});
