import type { BudgetDto } from '@guallet/api-client';
import { Money } from '@guallet/money';

export interface BudgetProgress {
  budgeted: Money;
  spent: Money;
  /** Negative when overspent. */
  remaining: Money;
  /** How much of the budget is spent. Over 100 when overspent. */
  percent: number;
}

export function getBudgetProgress(
  budget: Pick<BudgetDto, 'amount' | 'currency' | 'spent'>,
): BudgetProgress {
  // API returns numeric fields as strings despite the DTO typing them as number
  const budgeted = Money.fromCurrencyCode({
    amount: Number(budget.amount ?? 0),
    currencyCode: budget.currency,
  });
  // The API adds plain numbers, so 0.1 + 0.2 arrives as 0.30000000000000004.
  const spent = Money.fromCurrencyCode({
    amount: Number(budget.spent ?? 0),
    currencyCode: budget.currency,
  }).round();

  return {
    budgeted,
    spent,
    remaining: budgeted.subtract(spent),
    percent: budgeted.isPositive() ? spent.ratio(budgeted) * 100 : 0,
  };
}
