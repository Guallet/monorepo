import { Currency } from 'src/utils/Money';
import { parseImportAmount, parseOfxAmount } from './import-amount';

const EUR = Currency.fromISOCode('EUR');
const KWD = Currency.fromISOCode('KWD');

describe('parseImportAmount', () => {
  it('reads numbers without needing a format', () => {
    expect(parseImportAmount(-123.45, EUR)).toBe(-123.45);
    expect(parseImportAmount(1.234, KWD)).toBe(1.234);
    expect(parseImportAmount(1.234, KWD, '1.234,56')).toBe(1.234);
  });

  it('reads text in the format of the import', () => {
    expect(parseImportAmount('1,234', EUR, '1,234.56')).toBe(1234);
    expect(parseImportAmount('1,234', KWD, '1.234,56')).toBe(1.234);
    expect(() => parseImportAmount('1,234', EUR)).toThrow('Ambiguous amount');
  });

  it.each([null, undefined, true, '', {}, NaN, Infinity, 1e21, 1e-7, 1.234])(
    'rejects %j',
    (value) => {
      expect(() => parseImportAmount(value, EUR)).toThrow('Invalid amount');
    },
  );
});

describe('parseOfxAmount', () => {
  it('reads a point or a comma as the decimal separator', () => {
    expect(parseOfxAmount('-1234.56', EUR)).toBe(-1234.56);
    expect(parseOfxAmount('-1234,56', EUR)).toBe(-1234.56);
    expect(parseOfxAmount('1,234', KWD)).toBe(1.234);
    expect(parseOfxAmount('1.234', KWD)).toBe(1.234);
  });

  it.each([null, '', '1,234.56', '1.234,56', '1e999', '0x10', '1,234'])(
    'rejects %j',
    (value) => {
      expect(() => parseOfxAmount(value, EUR)).toThrow('Invalid amount');
    },
  );
});
