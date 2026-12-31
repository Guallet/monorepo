import { describe, expect, it } from 'vitest';
import { groupBalancesByCurrency } from './currencyTotals';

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
