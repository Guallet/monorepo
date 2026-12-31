import { describe, expect, it } from 'vitest';
import { formatAmount } from './formatAmount';

describe('formatAmount', () => {
  it.each([
    [1234.5, 'GBP', '£1,234.50'],
    [-12.3, 'EUR', '-€12.30'],
    [0, 'GBP', '£0.00'],
    [-1500, 'JPY', '-¥1,500'],
    [1.2345, 'KWD', 'KWD 1.235'],
  ])('formats %d %s with its symbol, digits and sign', (amount, code, text) => {
    // Intl separates a code from the amount with a non-breaking space.
    expect(formatAmount(amount, code).replace(/\u00a0/g, ' ')).toBe(text);
  });

  it('shows the code of an unknown currency', () => {
    expect(formatAmount(-3.5, 'ZZZ')).toBe('-3.5 ZZZ');
  });
});
