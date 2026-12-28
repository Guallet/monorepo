import { describe, expect, it } from 'vitest';
import { getBudgetTotals } from './budgetTotals';

describe('getBudgetTotals', () => {
  it('totals each currency on its own, preferred currency first', () => {
    const totals = getBudgetTotals(
      [
        { currency: 'EUR', amount: 100, spent: 150 },
        { currency: 'GBP', amount: 200, spent: 30 },
        { currency: 'GBP', amount: 200, spent: 70 },
      ],
      'GBP',
    );

    expect(
      totals.map((total) => [
        total.currency,
        total.budgeted.amount,
        total.spent.amount,
        total.remaining.amount,
        total.percent,
      ]),
    ).toEqual([
      ['GBP', 400, 100, 300, 25],
      ['EUR', 100, 150, -50, 150],
    ]);
  });

  it('adds codes in any case together', () => {
    const totals = getBudgetTotals(
      [
        { currency: 'gbp', amount: 100, spent: 10 },
        { currency: 'GBP', amount: 200, spent: 20 },
      ],
      'GBP',
    );
    expect(totals).toHaveLength(1);
    expect(totals[0].budgeted.amount).toBe(300);
  });

  it('leaves nothing over when the spending matches the budgets', () => {
    const [total] = getBudgetTotals(
      [{ currency: 'GBP', amount: 0.3, spent: 0.1 + 0.2 }],
      'GBP',
    );
    expect(total.remaining.amount).toBe(0);
    expect(total.percent).toBe(100);
  });

  it('uses 0% when nothing is budgeted', () => {
    const [total] = getBudgetTotals(
      [{ currency: 'GBP', amount: 0, spent: 10 }],
      'GBP',
    );
    expect(total.percent).toBe(0);
  });
});
