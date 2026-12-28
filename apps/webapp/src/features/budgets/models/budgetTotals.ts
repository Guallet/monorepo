import type { BudgetDto } from '@guallet/api-client';
import { isSameCurrency, sortCurrencies, sumMoney } from '@/utils/sumMoney';
import { getBudgetProgress, type BudgetProgress } from './budgetProgress';

export interface BudgetTotals extends BudgetProgress {
  currency: string;
}

/** Budget totals, one for each currency. */
export function getBudgetTotals(
  budgets: readonly Pick<BudgetDto, 'amount' | 'currency' | 'spent'>[],
  preferredCurrency: string,
): BudgetTotals[] {
  return sortCurrencies(
    budgets.map((budget) => budget.currency),
    preferredCurrency,
  ).map((currency) => {
    const matching = budgets.filter((budget) =>
      isSameCurrency(budget.currency, currency),
    );
    const amount = sumMoney(
      matching.map((budget) => Number(budget.amount ?? 0)),
      currency,
    ).amount;
    const spent = sumMoney(
      matching.map((budget) => getBudgetProgress(budget).spent.amount),
      currency,
    ).amount;
    return { currency, ...getBudgetProgress({ amount, spent, currency }) };
  });
}
