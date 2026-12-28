import type { BudgetDto } from '@guallet/api-client';
import type { Money } from '@guallet/money';
import { sortCurrencies, sumMoney } from '@/utils/sumMoney';

export interface BudgetTotals {
  currency: string;
  budgeted: Money;
  spent: Money;
  remaining: Money;
  /** How much of the budgets is spent. Over 100 when overspent. */
  percent: number;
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
    const matching = budgets.filter((budget) => budget.currency === currency);
    const budgeted = sumMoney(
      matching.map((budget) => Number(budget.amount ?? 0)),
      currency,
    );
    const spent = sumMoney(
      matching.map((budget) => Number(budget.spent ?? 0)),
      currency,
    );
    return {
      currency,
      budgeted,
      spent,
      remaining: budgeted.subtract(spent),
      percent: budgeted.isPositive() ? spent.ratio(budgeted) * 100 : 0,
    };
  });
}
