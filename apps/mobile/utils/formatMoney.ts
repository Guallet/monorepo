import { formatAmount } from '@guallet/luna-mobile/formatAmount';
import { InvalidCurrencyError, Money } from '@guallet/money';
import type { MoneyFormatOptions } from '@guallet/money';

/** Enough for the smallest unit of a code such as BTC. */
export const UNKNOWN_CURRENCY_DECIMALS = 8;

/** Keep unsupported saved codes visible so their records can still be edited. */
export function formatMoney(
  amount: number,
  currencyCode: string,
  options?: MoneyFormatOptions,
): string {
  try {
    return Money.fromCurrencyCode({ amount, currencyCode }).format(options);
  } catch (error) {
    if (!(error instanceof InvalidCurrencyError)) throw error;
    return formatAmount(
      amount,
      currencyCode,
      options?.locale,
      UNKNOWN_CURRENCY_DECIMALS,
    );
  }
}
