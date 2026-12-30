import type { PropertyDto } from '@guallet/api-client';
import { describe, expect, it } from 'vitest';
import { ownedPropertyValues } from './ownedPropertyValues';

describe('ownedPropertyValues', () => {
  it('leaves out sold properties', () => {
    const owned = { amount: 250000, currency: 'GBP' };
    const properties = [
      { saleDate: null, currentValue: owned },
      { saleDate: '2025-01-01', currentValue: { amount: 1, currency: 'GBP' } },
    ] as PropertyDto[];

    expect(ownedPropertyValues(properties)).toEqual([owned]);
  });
});
