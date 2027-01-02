import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { useTheme } from '../../theme';
import { formatAmount } from './formatAmount';

export interface AmountDisplayProps {
  amount: number;
  /** ISO 4217 code. It sets the symbol and the number of decimals. */
  currencyCode: string;
  /** BCP 47 tag from the user's settings. Defaults to `en-GB`. */
  locale?: string;
  /**
   * For a code outside ISO 4217, such as `BTC`, whose amounts would be rounded
   * to two decimals. Others know their own.
   */
  maximumFractionDigits?: number;
  /** Overrides the default typography and colour. */
  style?: StyleProp<TextStyle>;
}

/** Shows an amount of money, with its currency symbol and sign. */
export function AmountDisplay({
  amount,
  currencyCode,
  locale,
  maximumFractionDigits,
  style,
}: Readonly<AmountDisplayProps>) {
  const { colors, typography } = useTheme();

  return (
    <Text
      numberOfLines={1}
      style={[
        styles.amount,
        { color: colors.text.primary, fontSize: typography.sizes.md },
        style,
      ]}
    >
      {formatAmount(amount, currencyCode, locale, maximumFractionDigits)}
    </Text>
  );
}

const styles = StyleSheet.create({
  amount: {
    // Digits of the same width keep amounts aligned in lists.
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
});
