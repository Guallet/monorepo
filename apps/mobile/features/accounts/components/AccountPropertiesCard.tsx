import type { AccountDto } from '@guallet/api-client';
import { Label, useTheme } from '@guallet/luna-mobile';
import { StyleSheet, View } from 'react-native';
import { getPropertyRows } from '../models/accountProperties';
import { AccountSectionCard } from './AccountSectionCard';

export function AccountPropertiesCard({
  account,
}: Readonly<{ account: AccountDto }>) {
  const { colors, spacing } = useTheme();
  const rows = getPropertyRows(account);
  if (rows.length === 0) return null;

  return (
    <AccountSectionCard title="Account details">
      {rows.map(({ label, value }) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: ${value}`}
          style={[styles.row, { gap: spacing.md }]}
        >
          <Label color={colors.text.secondary} size="sm">
            {label}
          </Label>
          <Label size="sm" style={styles.value}>
            {value}
          </Label>
        </View>
      ))}
    </AccountSectionCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  value: { flexShrink: 1, fontVariant: ['tabular-nums'], textAlign: 'right' },
});
