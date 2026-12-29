import { Currency } from '@guallet/money';
import { NumberInput, NumberInputProps } from '@mantine/core';
import classes from './AmountInput.module.css';

const TONE_COLOURS = {
  default: undefined,
  positive: 'var(--gu-support-dark)',
  negative: 'var(--gu-money-neg)',
};

interface AmountInputProps extends NumberInputProps {
  currency: Currency;
  /** Colours the amount as money going out (red) or coming in (green). */
  tone?: 'default' | 'positive' | 'negative';
}

/**
 * The large amount field that leads a money form. Decimal places follow the
 * currency.
 */
export function AmountInput({
  currency,
  tone = 'default',
  ...props
}: Readonly<AmountInputProps>) {
  return (
    <NumberInput
      variant="unstyled"
      inputMode="decimal"
      hideControls
      thousandSeparator=","
      fixedDecimalScale
      decimalScale={currency.decimalPlaces}
      leftSection={currency.symbol}
      leftSectionWidth={Math.max(28, currency.symbol.length * 16 + 12)}
      leftSectionPointerEvents="none"
      classNames={{
        wrapper: classes.wrapper,
        input: classes.input,
        section: classes.section,
      }}
      {...props}
      styles={{ input: { color: TONE_COLOURS[tone] } }}
    />
  );
}
