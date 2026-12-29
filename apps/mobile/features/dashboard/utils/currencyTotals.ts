import { groupAmountsByCurrency, sumAmounts } from '../../../utils/sumAmounts';

export type CurrencyAmount = {
  currency: string;
  amount: number;
};

export type CurrencyCashflow = {
  currency: string;
  income: number;
  expense: number;
};

function compareCurrencies(
  first: string,
  second: string,
  preferredCurrency: string,
): number {
  if (first === preferredCurrency) return -1;
  if (second === preferredCurrency) return 1;
  return first.localeCompare(second);
}

export function groupBalancesByCurrency(
  accounts: ReadonlyArray<{ balance: CurrencyAmount }>,
  preferredCurrency: string,
): CurrencyAmount[] {
  const balances = groupAmountsByCurrency(
    accounts.map((account) => account.balance),
  );
  if (balances.size === 0) balances.set(preferredCurrency, []);

  return Array.from(balances, ([currency, amounts]) => ({
    currency,
    amount: sumAmounts(amounts, currency),
  })).sort((first, second) =>
    compareCurrencies(first.currency, second.currency, preferredCurrency),
  );
}

export function groupCashflowByCurrency(
  transactions: ReadonlyArray<CurrencyAmount>,
  preferredCurrency: string,
): CurrencyCashflow[] {
  const groups = groupAmountsByCurrency(transactions);
  if (groups.size === 0) groups.set(preferredCurrency, []);

  return Array.from(groups, ([currency, amounts]) => ({
    currency,
    income: sumAmounts(
      amounts.filter((amount) => amount > 0),
      currency,
    ),
    expense: Math.abs(
      sumAmounts(
        amounts.filter((amount) => amount < 0),
        currency,
      ),
    ),
  })).sort((first, second) =>
    compareCurrencies(first.currency, second.currency, preferredCurrency),
  );
}
