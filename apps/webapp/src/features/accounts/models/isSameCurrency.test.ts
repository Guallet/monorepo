import { describe, expect, it } from 'vitest';
import { isSameCurrency } from './isSameCurrency';

describe('isSameCurrency', () => {
  it('is true again after switching away and back to a lowercase currency', () => {
    const stored = 'gbp';
    expect(
      ['gbp', 'EUR', 'GBP'].map((selected) => isSameCurrency(stored, selected)),
    ).toEqual([true, false, true]);
  });
});
