import { Money } from '@guallet/money';
import { Text, TextProps } from '@mantine/core';
import { useTheme } from '@guallet/ui-react';

interface AmountLabelProps extends TextProps {
  amount: number;
  currencyCode: string;
  /**
   * Colour the amount by sign (positive green, negative red) and prefix
   * positive amounts with `+`, as DESIGN.MD's money rule requires.
   */
  colored?: boolean;
}

export function AmountLabel({
  amount,
  currencyCode,
  colored = false,
  ...props
}: Readonly<AmountLabelProps>) {
  const { colors } = useTheme();

  const signColor =
    amount > 0
      ? colors.support.dark
      : amount < 0
        ? colors.status.error
        : undefined;

  return (
    <Text
      size="lg"
      fw={700}
      c={colored ? signColor : undefined}
      {...props}
      style={{
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
        ...props.style,
      }}
    >
      {/* The API also accepts codes that there is no Money of. */}
      {Money.formatAmount(amount, currencyCode, { showPositiveSign: colored })}
    </Text>
  );
}
