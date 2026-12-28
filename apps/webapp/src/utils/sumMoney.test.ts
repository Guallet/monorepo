import { describe, expect, it } from 'vitest';
import { sortCurrencies, sumByCurrency, sumMoney } from './sumMoney';

describe('sumMoney', () => {
  it('adds amounts without floating point error', () => {
    expect(sumMoney([0.1, 0.2, -0.3], 'GBP').amount).toBe(0);
    expect(sumMoney(Array(100).fill(99.99), 'GBP').amount).toBe(9999);
  });

  it('returns zero in the currency for an empty list', () => {
    const total = sumMoney([], 'EUR');
    expect(total.amount).toBe(0);
    expect(total.currency.code).toBe('EUR');
  });
});

describe('sumByCurrency', () => {
  it('keeps currencies apart', () => {
    expect(
      sumByCurrency([
        { currency: 'GBP', amount: 0.1 },
        { currency: 'EUR', amount: 5 },
        { currency: 'GBP', amount: 0.2 },
      ]),
    ).toEqual({ GBP: 0.3, EUR: 5 });
  });

  it('returns no totals for no balances', () => {
    expect(sumByCurrency([])).toEqual({});
  });
});

describe('sortCurrencies', () => {
  it('lists each currency once, with the preferred one first', () => {
    expect(sortCurrencies(['USD', 'EUR', 'GBP', 'EUR'], 'GBP')).toEqual([
      'GBP',
      'EUR',
      'USD',
    ]);
  });

  it('leaves out a preferred currency that is not used', () => {
    expect(sortCurrencies(['USD', 'EUR'], 'GBP')).toEqual(['EUR', 'USD']);
  });
});
