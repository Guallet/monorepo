import { describe, expect, it } from 'vitest';
import { getBudgetProgress } from './budgetProgress';

describe('getBudgetProgress', () => {
  it('leaves nothing over when the spending matches the budget', () => {
    const progress = getBudgetProgress({
      currency: 'GBP',
      amount: 0.3,
      spent: 0.1 + 0.2,
    });

    expect(progress.remaining.amount).toBe(0);
    expect(progress.percent).toBe(100);
  });

  it('gives the same percentage however the spending was split', () => {
    const budget = { currency: 'GBP', amount: 0.8 };

    expect(getBudgetProgress({ ...budget, spent: 0.1 + 0.7 }).percent).toBe(
      getBudgetProgress({ ...budget, spent: 0.8 }).percent,
    );
  });

  it('uses 0% when nothing is budgeted', () => {
    expect(
      getBudgetProgress({ currency: 'GBP', amount: 0, spent: 5 }).percent,
    ).toBe(0);
  });
});
