import type { PropertyDto } from '@guallet/api-client';
import { describe, expect, it } from 'vitest';
import {
  gainPercentage,
  isAmountValid,
  loanToValue,
  propertyWorth,
  toMoneyDto,
} from './propertyMoney';

const gbp = (amount: number) => ({ amount, currency: 'GBP' });

const property: PropertyDto = {
  id: 'property',
  name: 'Home',
  address: null,
  notes: null,
  purchaseDate: null,
  purchasePrice: gbp(190000),
  purchaseCosts: gbp(10000),
  saleDate: null,
  salePrice: null,
  currentValue: gbp(250000),
  valuedOn: null,
  gain: gbp(50000),
  valuations: [],
  mortgageIds: [],
  mortgageDebt: gbp(100000),
  equity: gbp(150000),
};

describe('toMoneyDto', () => {
  it('reads an empty input as no amount, and zero as an amount', () => {
    expect(toMoneyDto('', 'GBP')).toBeNull();
    expect(toMoneyDto(0, 'GBP')).toEqual(gbp(0));
    expect(toMoneyDto('12.5', 'GBP')).toEqual(gbp(12.5));
  });
});

describe('isAmountValid', () => {
  it('refuses an amount that would be saved as another one', () => {
    expect(isAmountValid('9007199254740993', 'GBP')).toBe(false);
    expect(() => toMoneyDto('9007199254740993', 'GBP')).toThrow();
    // The input rounds a large amount to the nearest number it can hold.
    expect(isAmountValid(9007199254740992, 'GBP')).toBe(false);
    expect(isAmountValid(1.5, 'JPY')).toBe(false);
  });

  it('accepts empty, partly typed and normal amounts', () => {
    for (const value of ['', '12.', '0.50', 0, 250000.75]) {
      expect(isAmountValid(value, 'GBP')).toBe(true);
    }
  });
});

describe('propertyWorth', () => {
  it('is the sale price once sold', () => {
    expect(propertyWorth(property)).toEqual(gbp(250000));
    expect(propertyWorth({ ...property, salePrice: gbp(1) })).toEqual(gbp(1));
  });
});

describe('loanToValue', () => {
  it('is the debt as a percentage of the value', () => {
    expect(loanToValue(property)).toBe(40);
    expect(loanToValue({ ...property, currentValue: gbp(0) })).toBeNull();
    expect(loanToValue({ ...property, mortgageDebt: null })).toBeNull();
  });
});

describe('gainPercentage', () => {
  it('compares the gain with the price and the costs', () => {
    expect(gainPercentage(property)).toBe(25);
    expect(gainPercentage({ ...property, purchaseCosts: null })).toBeCloseTo(
      26.316,
      3,
    );
  });

  it('is null without anything paid to compare to', () => {
    expect(
      gainPercentage({
        ...property,
        purchasePrice: null,
        purchaseCosts: null,
        gain: null,
      }),
    ).toBeNull();
    expect(
      gainPercentage({
        ...property,
        purchasePrice: gbp(0),
        purchaseCosts: null,
      }),
    ).toBeNull();
  });
});
