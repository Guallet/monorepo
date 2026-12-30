import { Currency } from '@guallet/money';
import { NumberInput, NumberInputProps } from '@mantine/core';

interface MoneyInputProps extends NumberInputProps {
  currencyCode: string;
}

/** Field for an amount of zero or more, with the currency's decimals. */
export function MoneyInput({
  currencyCode,
  ...props
}: Readonly<MoneyInputProps>) {
  const currency = Currency.fromISOCode(currencyCode);

  return (
    <NumberInput
      inputMode="decimal"
      hideControls
      thousandSeparator=","
      allowNegative={false}
      decimalScale={currency.decimalPlaces}
      leftSection={currency.symbol}
      leftSectionWidth={Math.max(36, currency.symbol.length * 10 + 16)}
      leftSectionPointerEvents="none"
      {...props}
    />
  );
}
