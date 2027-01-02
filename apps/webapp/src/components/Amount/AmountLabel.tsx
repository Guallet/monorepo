import { ISO4217Currencies, Money } from '@guallet/money';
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
  // The API accepts some codes that the money package doesn't know. One of them
  // must not take the page down.
  let text = `${amount} ${currencyCode}`;
  if (Object.hasOwn(ISO4217Currencies, currencyCode)) {
    text = Money.fromCurrencyCode({ amount, currencyCode }).format({
      showPositiveSign: colored,
    });
  }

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
      {text}
    </Text>
  );
}
