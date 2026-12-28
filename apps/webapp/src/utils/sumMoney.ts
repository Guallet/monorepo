import { Currency, Money } from '@guallet/money';

/** Adds amounts in one currency. An empty list adds up to zero. */
export function sumMoney(
  amounts: readonly number[],
  currencyCode: string,
): Money {
  const currency = Currency.fromISOCode(currencyCode);
  if (amounts.length === 0) return Money.zero(currency);
  return Money.sum(amounts.map((amount) => Money.from({ amount, currency })));
}

/** Whether two currency codes match. The API accepts them in any case. */
export function isSameCurrency(a: string, b: string): boolean {
  return a.toUpperCase() === b.toUpperCase();
}

/** Adds balances separately for each currency, in order of appearance. */
export function sumByCurrency(
  balances: readonly { currency: string; amount: number }[],
): Record<string, number> {
  const amounts: Record<string, number[]> = {};
  for (const { currency, amount } of balances) {
    (amounts[currency.toUpperCase()] ??= []).push(amount);
  }
  return Object.fromEntries(
    Object.entries(amounts).map(([currency, values]) => [
      currency,
      sumMoney(values, currency).amount,
    ]),
  );
}

/** Unique codes in upper case: the preferred one first, then alphabetically. */
export function sortCurrencies(
  currencies: Iterable<string>,
  preferredCurrency: string,
): string[] {
  const codes = Array.from(currencies, (code) => code.toUpperCase());
  const preferred = preferredCurrency.toUpperCase();
  return [...new Set(codes)].sort((a, b) => {
    if (a === preferred) return -1;
    if (b === preferred) return 1;
    return a.localeCompare(b);
  });
}

/**
 * Formats totals shown side by side. Some currencies share a symbol, such as
 * "$" for US and Canadian dollars; those show their code instead. Pass every
 * total on the screen together, even if they belong to separate lists.
 */
export function formatTotals(
  totals: readonly Money[],
  locale?: string,
): string[] {
  return totals.map((total) =>
    total.format({
      locale,
      useSymbol: totals.every(
        ({ currency }) =>
          currency.code === total.currency.code ||
          currency.symbol !== total.currency.symbol,
      ),
    }),
  );
}
