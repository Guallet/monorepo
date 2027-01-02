import { describe, expect, it } from 'vitest';
import { formatMoney } from './formatMoney';

describe('formatMoney', () => {
  it('uses Money formatting and forwards options for supported currencies', () => {
    expect(
      formatMoney(12.5, 'USD', { locale: 'en-GB', useSymbol: false }),
    ).toBe('USD 12.50');
    expect(
      formatMoney(12.5, 'CAD', { locale: 'en-GB', useSymbol: false }),
    ).toBe('CAD 12.50');
  });

  it('shows an unsupported code without throwing or rounding', () => {
    const format = (...args: Parameters<typeof formatMoney>) =>
      formatMoney(...args).replace(/\u00a0/g, ' ');
    expect(format(12.5, 'ZZZ')).toBe('ZZZ 12.50');
    expect(format(0.0015, 'BTC', { locale: 'es-ES' })).toBe('0,0015 BTC');
    expect(format(12.5, 'POINTS')).toBe('12.5 POINTS');
  });

  it('does not hide invalid amounts', () => {
    expect(() => formatMoney(Number.NaN, 'USD')).toThrow();
  });
});
