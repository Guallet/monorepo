import {
  AMOUNT_FORMATS,
  AmbiguousAmountError,
  type AmountFormat,
  Currency,
  InvalidAmountError,
  InvalidCurrencyError,
  Money,
} from './Money';

const parse = (text: string, code = 'EUR', format?: AmountFormat) =>
  Money.parse({ text, currency: Currency.fromISOCode(code), format }).amount;

describe('Currency', () => {
  it.each([
    ['JPY', 0],
    ['eur', 2],
    ['KWD', 3],
    ['UYW', 4],
  ])('knows the decimals of %s', (code, decimalPlaces) => {
    expect(Currency.fromISOCode(code)).toEqual({
      code: code.toUpperCase(),
      decimalPlaces,
    });
  });

  it.each(['', 'ABC', 'EURO'])('rejects the code %j', (code) => {
    expect(() => Currency.fromISOCode(code)).toThrow(InvalidCurrencyError);
  });
});

describe('Money', () => {
  it.each([NaN, Infinity, -Infinity])('rejects the amount %s', (amount) => {
    const currency = Currency.fromISOCode('EUR');
    expect(() => Money.from({ amount, currency })).toThrow(InvalidAmountError);
  });

  it.each(AMOUNT_FORMATS)('reads amounts written like %s', (format) => {
    expect(parse(format, 'EUR', format)).toBe(1234.56);
    expect(parse(`-${format}`, 'EUR', format)).toBe(-1234.56);
    expect(parse(format)).toBe(1234.56);
  });

  it('uses the format to tell decimals from thousands', () => {
    expect(parse('1,234', 'KWD', '1,234.56')).toBe(1234);
    expect(parse('1,234', 'KWD', '1.234,56')).toBe(1.234);
    expect(() => parse('1.234,56', 'EUR', '1,234.56')).toThrow(
      InvalidAmountError,
    );
  });

  it.each(['1,234', '-1.234', '12.500'])(
    'rejects %s as ambiguous without a format',
    (text) => {
      expect(() => parse(text)).toThrow(AmbiguousAmountError);
    },
  );

  it.each([
    ['-0', 0],
    ['.5', 0.5],
    ['-115,53', -115.53],
    ['  123.4500 ', 123.45],
    ['1,234,567', 1234567],
    ['1\u202f234,5', 1234.5],
    ['\u221212.5', -12.5],
  ])('reads %j without a format', (text, expected) => {
    expect(parse(text)).toBe(expected);
  });

  it.each(['', '-', '.', 'abc', '1e999', '1e3', '0x10', 'Infinity', '£5'])(
    'rejects %j',
    (text) => {
      expect(() => parse(text)).toThrow(InvalidAmountError);
    },
  );

  it.each([
    ['JPY', '1234.00', '1234.5'],
    ['EUR', '12.34', '12.345'],
    ['KWD', '1.234', '1.2345'],
  ])('enforces the decimals of %s', (code, valid, invalid) => {
    expect(parse(valid, code, '1,234.56')).toBe(Number(valid));
    expect(() => parse(invalid, code, '1,234.56')).toThrow(InvalidAmountError);
  });

  it('rejects amounts too large to be exact', () => {
    expect(() => parse('90071992547409.93')).toThrow('too many digits');
    expect(() => parse('9'.repeat(400))).toThrow('too many digits');
  });
});
