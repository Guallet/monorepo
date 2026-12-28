import { describe, expect, it } from 'vitest';
import { groupAmountsByCurrency, sumAmounts } from './sumAmounts';

describe('sumAmounts', () => {
  it('adds amounts without floating point error', () => {
    expect(sumAmounts([0.1, 0.2, -0.3], 'GBP')).toBe(0);
  });

  it('returns zero for an empty list', () => {
    expect(sumAmounts([], 'GBP')).toBe(0);
  });

  it('still adds amounts with an unsupported currency code', () => {
    expect(sumAmounts([1, 2.5], 'ZZZ')).toBe(3.5);
  });

  it('does not hide invalid amounts', () => {
    expect(() => sumAmounts([Number.NaN], 'GBP')).toThrow();
  });
});

describe('groupAmountsByCurrency', () => {
  it('keeps currencies apart', () => {
    const groups = groupAmountsByCurrency([
      { currency: 'GBP', amount: 1 },
      { currency: 'EUR', amount: 5 },
      { currency: 'GBP', amount: 2 },
    ]);
    expect([...groups]).toEqual([
      ['GBP', [1, 2]],
      ['EUR', [5]],
    ]);
  });
});
