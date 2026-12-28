import { Currency, InvalidCurrencyError, Money } from '@guallet/money';

/**
 * Adds amounts in one currency. Unsupported saved codes are added as plain
 * numbers, so their records stay visible (see formatMoney).
 */
export function sumAmounts(
  amounts: readonly number[],
  currencyCode: string,
): number {
  if (amounts.length === 0) return 0;
  try {
    const currency = Currency.fromISOCode(currencyCode);
    return Money.sum(amounts.map((amount) => Money.from({ amount, currency })))
      .amount;
  } catch (error) {
    if (!(error instanceof InvalidCurrencyError)) throw error;
    return amounts.reduce((total, amount) => total + amount, 0);
  }
}

/**
 * Rounds an amount to its currency's precision, which removes floating-point
 * errors from totals added elsewhere. Unsupported saved codes are left as is.
 */
export function roundAmount(amount: number, currencyCode: string): number {
  try {
    return Money.fromCurrencyCode({ amount, currencyCode }).round().amount;
  } catch (error) {
    if (!(error instanceof InvalidCurrencyError)) throw error;
    return amount;
  }
}

/** Groups amounts by currency, in order of appearance. */
export function groupAmountsByCurrency(
  items: readonly { currency: string; amount: number }[],
): Map<string, number[]> {
  const groups = new Map<string, number[]>();
  for (const { currency, amount } of items) {
    const amounts = groups.get(currency);
    if (amounts) amounts.push(amount);
    else groups.set(currency, [amount]);
  }
  return groups;
}
