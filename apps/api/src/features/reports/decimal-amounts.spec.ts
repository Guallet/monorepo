import {
  absDecimal,
  addDecimals,
  decimalSign,
  subtractDecimals,
  trimDecimal,
} from './decimal-amounts';

describe('decimal amounts', () => {
  it('adds decimals with different scales exactly', () => {
    expect(addDecimals('0.1', '0.2')).toBe('0.3');
    expect(addDecimals('1234.5', '0.06')).toBe('1234.56');
    expect(addDecimals('0', '0.005')).toBe('0.005');
    expect(addDecimals(1, 2)).toBe('3');
  });

  it('subtracts into negative results', () => {
    expect(subtractDecimals('0.3', '7.3')).toBe('-7.0');
    expect(subtractDecimals('0.004', '0.5')).toBe('-0.496');
    expect(subtractDecimals('5', '5')).toBe('0');
  });

  it('reads signs and absolute values', () => {
    expect(decimalSign('-0.01')).toBe(-1);
    expect(decimalSign('0.000')).toBe(0);
    expect(decimalSign('12')).toBe(1);
    expect(absDecimal('-3.50')).toBe('3.50');
  });

  it('expands numbers written in exponent form', () => {
    expect(addDecimals(1e-7, '0')).toBe('0.00000010000000000000');
  });

  it('rejects values that are not decimals', () => {
    expect(() => addDecimals('abc', '1')).toThrow(TypeError);
  });

  it('trims trailing fractional zeros', () => {
    expect(trimDecimal('7.300')).toBe('7.3');
    expect(trimDecimal('-7.0')).toBe('-7');
    expect(trimDecimal('0.000')).toBe('0');
    expect(trimDecimal('-0.0')).toBe('0');
    expect(trimDecimal('120')).toBe('120');
  });
});
