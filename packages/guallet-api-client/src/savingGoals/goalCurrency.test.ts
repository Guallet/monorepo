import { describe, expect, it } from 'vitest';
import { goalCurrency } from './goalCurrency';

describe('goalCurrency', () => {
  const accounts = [
    { id: 'a', currency: 'EUR' },
    { id: 'b', currency: 'GBP' },
    { id: 'c', currency: 'GBP' },
    { id: 'd', currency: 'EUR' },
    { id: 'e', currency: 'USD' },
  ];
  const mixed = { accounts: ['a', 'b', 'deleted'], currency: 'GBP' };

  it.each([
    ['the currency of the accounts', ['a'], 'EUR', false],
    ['its own while the mixed accounts are the same', ['b', 'a'], 'GBP', false],
    ['its own while it names a deleted one', mixed.accounts, 'GBP', false],
    ['mixed for other accounts', ['a', 'b', 'c'], 'GBP', true],
    ['its own without accounts', [], 'GBP', false],
  ])('gives a goal %s', (_name, ids, currency, isMixed) => {
    expect(goalCurrency(mixed, ids, accounts)).toEqual({ currency, isMixed });
  });

  it.each([
    ['removing one in its currency', ['a', 'b', 'e'], false],
    ['removing the last one in its currency', ['a', 'e'], true],
    ['adding one in another currency', ['a', 'b', 'c', 'd', 'e'], true],
    ['replacing one', ['a', 'b', 'd', 'e'], true],
  ])('checks a mixed goal after %s', (_name, ids, isMixed) => {
    const goal = { accounts: ['a', 'b', 'c', 'e'], currency: 'GBP' };
    expect(goalCurrency(goal, ids, accounts)).toEqual({
      currency: 'GBP',
      isMixed,
    });
  });

  it.each([
    [[], null, false],
    [['b', 'c'], 'GBP', false],
    [['a', 'b'], 'EUR', true],
  ])('gives a new goal with %j %s', (ids, currency, isMixed) => {
    expect(goalCurrency(null, ids, accounts)).toEqual({ currency, isMixed });
  });
});
