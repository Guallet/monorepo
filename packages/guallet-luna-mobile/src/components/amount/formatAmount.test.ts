import { describe, expect, it } from 'vitest';
import { formatAmount } from './formatAmount';

/** Intl separates some amounts and symbols with a non-breaking space. */
const format = (...args: Parameters<typeof formatAmount>) =>
  formatAmount(...args).replace(/\u00a0/g, ' ');

describe('formatAmount', () => {
  it.each([
    [1234.5, 'GBP', '£1,234.50'],
    [-12.3, 'EUR', '-€12.30'],
    [0, 'GBP', '£0.00'],
    [-1500, 'JPY', '-¥1,500'],
    [1.2345, 'KWD', 'KWD 1.235'],
  ])('formats %d %s as en-GB by default', (amount, code, text) => {
    expect(format(amount, code)).toBe(text);
  });

  it('follows the locale', () => {
    expect(format(-12345.6, 'EUR', 'es-ES')).toBe('-12.345,60 €');
    expect(format(12345.6, 'USD', 'en-US')).toBe('$12,345.60');
  });

  it('groups four digits in every locale', () => {
    expect(format(1234.5, 'EUR', 'es-ES')).toBe('1.234,50 €');
  });

  it('keeps two decimals for a known currency without a symbol', () => {
    expect(format(1.23456, 'CHF')).toBe('CHF 1.23');
  });

  it('shows the code of an unknown currency', () => {
    expect(format(-3.5, 'ZZZ')).toBe('-ZZZ 3.50');
    expect(format(0.0015, 'BTC', 'en-GB', 8)).toBe('BTC 0.0015');
    expect(format(-3.5, 'POINTS')).toBe('-3.5 POINTS');
  });
});
