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
  const money = Money.fromCurrencyCode({
    amount,
    currencyCode,
  });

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
      {colored && amount > 0 ? '+' : ''}
      {money.format()}
    </Text>
  );
}
