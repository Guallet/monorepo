import { groupAmountsByCurrency, sumAmounts } from '../../../utils/sumAmounts';

export type CurrencyAmount = {
  currency: string;
  amount: number;
};

/** The preferred currency first, then alphabetically. */
export function sortByCurrency<T extends { currency: string }>(
  items: readonly T[],
  preferredCurrency: string,
): T[] {
  return [...items].sort((a, b) => {
    if (a.currency === b.currency) return 0;
    if (a.currency === preferredCurrency) return -1;
    if (b.currency === preferredCurrency) return 1;
    return a.currency.localeCompare(b.currency);
  });
}

export function groupBalancesByCurrency(
  accounts: ReadonlyArray<{ balance: CurrencyAmount }>,
  preferredCurrency: string,
): CurrencyAmount[] {
  const balances = groupAmountsByCurrency(
    accounts.map((account) => account.balance),
  );
  if (balances.size === 0) balances.set(preferredCurrency, []);

  return sortByCurrency(
    Array.from(balances, ([currency, amounts]) => ({
      currency,
      amount: sumAmounts(amounts, currency),
    })),
    preferredCurrency,
  );
}
