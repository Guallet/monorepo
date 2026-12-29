import { describe, expect, it } from 'vitest';
import { monthlyInAndOut, spendingByCategory } from './transactionBreakdown';

const transaction = (
  amount: number,
  currency: string,
  categoryId: string | null = 'food',
  date = new Date(2026, 0, 15),
) => ({ amount, currency, categoryId, date });

describe('spendingByCategory', () => {
  it('only counts categorised spending in the chosen currency', () => {
    const transactions = [
      transaction(-10, 'GBP'),
      transaction(-0.1, 'GBP', 'travel'),
      transaction(-20, 'GBP', 'travel'),
      transaction(-500, 'EUR'),
      transaction(50, 'GBP'),
      transaction(-5, 'GBP', null),
    ];

    expect(spendingByCategory(transactions, 'GBP')).toEqual([
      { categoryId: 'travel', amount: 20.1 },
      { categoryId: 'food', amount: 10 },
    ]);
    expect(spendingByCategory(transactions, 'EUR')).toEqual([
      { categoryId: 'food', amount: 500 },
    ]);
  });
});

describe('currency codes in lower case', () => {
  const transactions = [transaction(-10, 'gbp'), transaction(-5, 'GBP')];

  it('count towards the same currency', () => {
    expect(spendingByCategory(transactions, 'GBP')).toEqual([
      { categoryId: 'food', amount: 15 },
    ]);
    expect(monthlyInAndOut(transactions, 'GBP')).toMatchObject([
      { income: 0, spending: 15 },
    ]);
  });
});

describe('monthlyInAndOut', () => {
  it('totals each month in the chosen currency, oldest first', () => {
    const february = new Date(2026, 1, 1);
    const months = monthlyInAndOut(
      [
        transaction(-30, 'GBP', null, february),
        transaction(100, 'GBP'),
        transaction(-40, 'GBP'),
        transaction(900, 'EUR'),
      ],
      'GBP',
    );

    expect(
      months.map(({ date, income, spending }) => [
        date.getMonth(),
        income,
        spending,
      ]),
    ).toEqual([
      [0, 100, 40],
      [1, 0, 30],
    ]);
  });
});
