import { describe, expect, it } from 'vitest';
import { propertyChanges, type PropertyFields } from './propertyChanges';

const gbp = (amount: number) => ({ amount, currency: 'GBP' });

const opened: PropertyFields = {
  name: 'Home',
  address: '1 Test Street',
  notes: null,
  purchaseDate: '2020-01-01',
  purchasePrice: gbp(200000),
  purchaseCosts: null,
  mortgageIds: ['a', 'b'],
};

describe('propertyChanges', () => {
  it('leaves the mortgages out of an edit of the notes', () => {
    // Another tab can have linked a mortgage since the form was opened.
    expect(propertyChanges(opened, { ...opened, notes: 'New roof' })).toEqual({
      notes: 'New roof',
    });
  });

  it('sends an empty list only when the mortgages are cleared', () => {
    expect(propertyChanges(opened, { ...opened, mortgageIds: [] })).toEqual({
      mortgageIds: [],
    });
    expect(
      propertyChanges(
        { ...opened, mortgageIds: [] },
        { ...opened, mortgageIds: [] },
      ),
    ).toEqual({});
  });

  it('compares amounts and mortgages by their content', () => {
    expect(
      propertyChanges(opened, {
        ...opened,
        purchasePrice: gbp(200000),
        mortgageIds: ['b', 'a'],
      }),
    ).toEqual({});
  });

  it('sends every field that changed, null to clear it', () => {
    const saved: PropertyFields = {
      name: 'Flat',
      address: null,
      notes: 'Sunny',
      purchaseDate: null,
      purchasePrice: null,
      purchaseCosts: gbp(1),
      mortgageIds: ['a', 'c'],
    };
    expect(propertyChanges(opened, saved)).toEqual(saved);
  });
});
