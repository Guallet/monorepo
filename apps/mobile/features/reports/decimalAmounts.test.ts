import { describe, expect, it } from 'vitest';
import { addDecimalStrings } from './decimalAmounts';

describe('addDecimalStrings', () => {
  it('adds decimals with different scales exactly', () => {
    expect(addDecimalStrings('0.1', '0.2')).toBe('0.3');
    expect(addDecimalStrings('100000000000000.5', '0.01')).toBe(
      '100000000000000.51',
    );
    expect(addDecimalStrings('0', '0.01499999999999999')).toBe(
      '0.01499999999999999',
    );
  });

  it('handles negative results and zero', () => {
    expect(addDecimalStrings('-1.25', '0.25')).toBe('-1');
    expect(addDecimalStrings('-0.5', '0.5')).toBe('0');
  });

  it('rejects values that are not decimals', () => {
    expect(() => addDecimalStrings('abc', '1')).toThrow(TypeError);
  });
});
