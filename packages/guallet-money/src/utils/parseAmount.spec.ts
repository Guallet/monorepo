import { AmbiguousAmountError, InvalidAmountError } from '../errors';
import { Currency } from '../models/Currency';
import { AMOUNT_FORMATS, parseAmount } from './parseAmount';

describe('parseAmount', () => {
  it.each(AMOUNT_FORMATS)('reads amounts written like %s', (format) => {
    expect(parseAmount(format, { format })).toBe(1234.56);
    expect(parseAmount(`-${format}`, { format })).toBe(-1234.56);
    expect(parseAmount(format)).toBe(1234.56);
  });

  it('uses the format to tell decimals from thousands', () => {
    expect(parseAmount('1,234', { format: '1,234.56' })).toBe(1234);
    expect(parseAmount('1,234', { format: '1.234,56' })).toBe(1.234);
    expect(parseAmount('1.234', { format: '1,234.56' })).toBe(1.234);
    expect(parseAmount('1.234', { format: '1.234,56' })).toBe(1234);
  });

  it.each(['1,234', '-1,234', '1.234', '12.500', '999,999', '1.000'])(
    'rejects %s as ambiguous without a format',
    (text) => {
      expect(() => parseAmount(text)).toThrow(AmbiguousAmountError);
    },
  );

  it.each([
    ['0', 0],
    ['-0', 0],
    ['123', 123],
    ['+123', 123],
    ['007', 7],
    ['.5', 0.5],
    ['5.', 5],
    ['123.45', 123.45],
    ['-115,53', -115.53],
    ['  123,45  ', 123.45],
    ['0,123', 0.123],
    ['1234,567', 1234.567],
    ['1,234,567', 1234567],
    ['1.234.567,8', 1234567.8],
    ['1 234', 1234],
    ['1\u00a0234,5', 1234.5],
    ['1\u202f234,5', 1234.5],
    ['1\u2019234.5', 1234.5],
    ['\u221212.5', -12.5],
  ])('reads %j without a format', (text, expected) => {
    expect(parseAmount(text)).toBe(expected);
  });

  it.each([
    '',
    ' ',
    '-',
    '.',
    ',',
    'abc',
    '1e999',
    '1e3',
    '1E-2',
    '0x10',
    '0b1',
    'Infinity',
    '-Infinity',
    'NaN',
    '1,23,456',
    '12,34.5',
    '1.2.3',
    '1,234,56',
    '1.234,567,8',
    '--1',
    '- 1',
    '£5',
    '1\n234',
  ])('rejects %j', (text) => {
    expect(() => parseAmount(text)).toThrow(InvalidAmountError);
    for (const format of AMOUNT_FORMATS) {
      expect(() => parseAmount(text, { format })).toThrow(InvalidAmountError);
    }
  });

  it('rejects thousands separators of another format', () => {
    expect(() => parseAmount('1.234,56', { format: '1,234.56' })).toThrow(
      InvalidAmountError,
    );
  });

  it.each([
    ['JPY', '1234', 1234],
    ['JPY', '1234.00', 1234],
    ['EUR', '-12.34', -12.34],
    ['EUR', '12.3400', 12.34],
    ['KWD', '1.234', 1.234],
  ])('accepts the decimals of %s in %s', (code, text, expected) => {
    const currency = Currency.fromISOCode(code);
    expect(parseAmount(text, { currency, format: '1,234.56' })).toBe(expected);
  });

  it.each([
    ['JPY', '1234.5'],
    ['EUR', '12.345'],
    ['KWD', '1.2345'],
  ])('rejects more decimals than %s has in %s', (code, text) => {
    const currency = Currency.fromISOCode(code);
    expect(() => parseAmount(text, { currency, format: '1,234.56' })).toThrow(
      `${code} has ${currency.decimalPlaces} decimal places`,
    );
  });

  it('rejects amounts too large to be exact', () => {
    expect(parseAmount('40000000000000.02')).toBe(40000000000000.02);
    expect(() => parseAmount('70368744177664.01')).toThrow('too many digits');
    expect(() => parseAmount('9007199254740993')).toThrow('too many digits');
    expect(() => parseAmount('9'.repeat(400))).toThrow('too many digits');
  });
});
