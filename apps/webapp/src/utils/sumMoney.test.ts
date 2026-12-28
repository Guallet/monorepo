import { describe, expect, it } from 'vitest';
import {
  formatTotals,
  sortCurrencies,
  sumByCurrency,
  sumMoney,
} from './sumMoney';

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

  it('adds codes in any case together', () => {
    expect(
      sumByCurrency([
        { currency: 'GBP', amount: 1 },
        { currency: 'gbp', amount: 2 },
      ]),
    ).toEqual({ GBP: 3 });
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

  it('ignores the case of the codes', () => {
    expect(sortCurrencies(['eur', 'EUR', 'gbp'], 'Gbp')).toEqual([
      'GBP',
      'EUR',
    ]);
  });

  it('leaves out a preferred currency that is not used', () => {
    expect(sortCurrencies(['USD', 'EUR'], 'GBP')).toEqual(['EUR', 'USD']);
  });
});

describe('formatTotals', () => {
  it('uses symbols when they are different', () => {
    expect(
      formatTotals([sumMoney([10], 'GBP'), sumMoney([5], 'EUR')], 'en-GB'),
    ).toEqual(['£10.00', '€5.00']);
  });

  it('uses codes for currencies that share a symbol', () => {
    const totals = ['USD', 'GBP', 'CAD'].map((code) => sumMoney([10], code));
    const [usd, gbp, cad] = formatTotals(totals, 'en-GB');

    expect(usd).toContain('USD');
    expect(gbp).toBe('£10.00');
    expect(cad).toContain('CAD');
  });

  it('keeps the symbol for totals in the same currency', () => {
    expect(
      formatTotals([sumMoney([10], 'GBP'), sumMoney([5], 'GBP')], 'en-GB'),
    ).toEqual(['£10.00', '£5.00']);
  });
});
