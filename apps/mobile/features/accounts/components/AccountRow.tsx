import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AccountDto } from '@guallet/api-client';
import { ISO4217Currencies } from '@guallet/money';
import { AmountDisplay, useTheme } from '@guallet/luna-mobile';
import { AccountImage } from '@/components/avatars';
import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import { UNKNOWN_CURRENCY_DECIMALS } from '@/utils/formatMoney';
import { formatAccountCurrency, getAccountTypeLabel } from '../models/account';

export function AccountRow({
  account,
  onPress,
}: Readonly<{ account: AccountDto; onPress: () => void }>) {
  const { colors, spacing, typography } = useTheme();
  const { languageTag } = useMobileUserPreferences();
  let maximumFractionDigits: number | undefined;
  if (!ISO4217Currencies[account.currency]) {
    maximumFractionDigits = UNKNOWN_CURRENCY_DECIMALS;
  }
  const isNegative = account.balance.amount < 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${account.name}, ${formatAccountCurrency(account.balance.amount, account.currency, { locale: languageTag })}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          borderBottomColor: colors.surface.border.primary,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <AccountImage
        name={account.name}
        institutionId={account.institutionId}
        size={42}
      />
      <View style={[styles.details, { gap: spacing.xs }]}>
        <Text
          numberOfLines={1}
          style={[
            styles.name,
            { color: colors.text.primary, fontSize: typography.sizes.md },
          ]}
        >
          {account.name}
        </Text>
        <Text
          numberOfLines={1}
          style={[
            styles.meta,
            { color: colors.text.secondary, fontSize: typography.sizes.xs },
          ]}
        >
          {account.sourceName ?? getAccountTypeLabel(account.type)} ·{' '}
          {account.currency}
        </Text>
      </View>
      <View style={styles.amountColumn}>
        <AmountDisplay
          amount={account.balance.amount}
          currencyCode={account.currency}
          locale={languageTag}
          maximumFractionDigits={maximumFractionDigits}
          style={[styles.amount, isNegative && { color: colors.status.error }]}
        />
        <Text style={[styles.chevron, { color: colors.text.secondary }]}>
          ›
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 12,
  },
  details: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontWeight: '600',
  },
  meta: {},
  amountColumn: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 8,
    maxWidth: '45%',
  },
  amount: {
    flexShrink: 1,
  },
  chevron: {
    fontSize: 25,
    lineHeight: 25,
  },
});
