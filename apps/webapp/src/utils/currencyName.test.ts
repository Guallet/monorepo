import { describe, expect, it } from 'vitest';
import { Currency } from '@guallet/money';
import { getCurrencyName } from './currencyName';

describe('getCurrencyName', () => {
  const pound = Currency.fromISOCode('GBP');

  it('keeps the English name in English', () => {
    expect(getCurrencyName(pound, 'en-GB')).toBe(pound.name);
  });

  it('translates the name', () => {
    expect(getCurrencyName(pound, 'es')).toBe('Libra esterlina');
  });

  it('falls back to the English name for an unknown code', () => {
    expect(getCurrencyName({ code: 'ZZZ', name: 'Unknown' }, 'es')).toBe(
      'Unknown',
    );
  });
});
