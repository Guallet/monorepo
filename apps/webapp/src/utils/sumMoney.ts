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

/** Adds balances separately for each currency, in order of appearance. */
export function sumByCurrency(
  balances: readonly { currency: string; amount: number }[],
): Record<string, number> {
  const amounts: Record<string, number[]> = {};
  for (const { currency, amount } of balances) {
    (amounts[currency] ??= []).push(amount);
  }
  return Object.fromEntries(
    Object.entries(amounts).map(([currency, values]) => [
      currency,
      sumMoney(values, currency).amount,
    ]),
  );
}

/** Unique currency codes: the preferred one first, then alphabetically. */
export function sortCurrencies(
  currencies: Iterable<string>,
  preferredCurrency: string,
): string[] {
  return [...new Set(currencies)].sort((a, b) => {
    if (a === preferredCurrency) return -1;
    if (b === preferredCurrency) return 1;
    return a.localeCompare(b);
  });
}

/**
 * Formats totals shown side by side. Some currencies share a symbol, such as
 * "$" for US and Canadian dollars; those show their code instead.
 */
export function formatTotals(
  totals: readonly Money[],
  locale?: string,
): string[] {
  const symbols = totals.map((total) => total.currency.symbol);
  return totals.map((total, index) =>
    total.format({
      locale,
      useSymbol: symbols.every(
        (symbol, other) => other === index || symbol !== symbols[index],
      ),
    }),
  );
}
