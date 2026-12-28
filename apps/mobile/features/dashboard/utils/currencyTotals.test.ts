import { describe, expect, it } from 'vitest';
import {
  groupBalancesByCurrency,
  groupCashflowByCurrency,
} from './currencyTotals';

const gbp = (amount: number) => ({ currency: 'GBP', amount });
const eur = (amount: number) => ({ currency: 'EUR', amount });

describe('groupBalancesByCurrency', () => {
  it('totals each currency exactly, preferred currency first', () => {
    const accounts = [eur(5), gbp(0.1), gbp(0.2)].map((balance) => ({
      balance,
    }));
    expect(groupBalancesByCurrency(accounts, 'GBP')).toEqual([
      gbp(0.3),
      eur(5),
    ]);
  });

  it('returns zero in the preferred currency without accounts', () => {
    expect(groupBalancesByCurrency([], 'GBP')).toEqual([gbp(0)]);
  });
});

describe('groupCashflowByCurrency', () => {
  it('separates income from expenses in each currency', () => {
    expect(
      groupCashflowByCurrency(
        [gbp(0.1), gbp(0.2), gbp(-1.1), gbp(-2.2), eur(-5)],
        'GBP',
      ),
    ).toEqual([
      { currency: 'GBP', income: 0.3, expense: 3.3 },
      { currency: 'EUR', income: 0, expense: 5 },
    ]);
  });

  it('returns zeros in the preferred currency without transactions', () => {
    expect(groupCashflowByCurrency([], 'GBP')).toEqual([
      { currency: 'GBP', income: 0, expense: 0 },
    ]);
  });
});
