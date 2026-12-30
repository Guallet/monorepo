import {
  AMOUNT_FORMATS,
  AmbiguousAmountError,
  type AmountFormat,
  Currency,
  InvalidAmountError,
  InvalidCurrencyError,
  Money,
} from './Money';

const EUR = Currency.fromISOCode('EUR');

/** The amount read from the text, or the name of the error. */
function read(text: string, format?: AmountFormat, code = 'UYW') {
  const currency = Currency.fromISOCode(code);
  try {
    return Money.parse({ text, currency, format }).amount;
  } catch (error) {
    return (error as Error).name;
  }
}

const INVALID = 'InvalidAmountError';
const AMBIGUOUS = 'AmbiguousAmountError';

describe('Currency', () => {
  // Spelled out, so a change to the table in Money.ts has to be deliberate.
  const codes: [decimals: number, codes: string[]][] = [
    [
      0,
      [
        ...['BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG'],
        ...['RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XDR', 'XOF', 'XPF', 'XSU'],
        'XUA',
      ],
    ],
    [
      2,
      [
        ...['AED', 'AFN', 'ALL', 'AMD', 'ANG', 'AOA', 'ARS', 'AUD', 'AWG'],
        ...['AZN', 'BAM', 'BBD', 'BDT', 'BGN', 'BMD', 'BND', 'BOB', 'BRL'],
        ...['BSD', 'BTN', 'BWP', 'BYN', 'BZD', 'CAD', 'CDF', 'CHF', 'CNY'],
        ...['COP', 'CRC', 'CUC', 'CUP', 'CVE', 'CZK', 'DKK', 'DOP', 'DZD'],
        ...['EGP', 'ERN', 'ETB', 'EUR', 'FJD', 'FKP', 'GBP', 'GEL', 'GHS'],
        ...['GIP', 'GMD', 'GTQ', 'GYD', 'HKD', 'HNL', 'HTG', 'HUF', 'IDR'],
        ...['ILS', 'INR', 'IRR', 'JMD', 'KES', 'KGS', 'KHR', 'KPW', 'KYD'],
        ...['KZT', 'LAK', 'LBP', 'LKR', 'LRD', 'LSL', 'MAD', 'MDL', 'MGA'],
        ...['MKD', 'MMK', 'MNT', 'MOP', 'MRU', 'MUR', 'MVR', 'MWK', 'MXN'],
        ...['MYR', 'MZN', 'NAD', 'NGN', 'NIO', 'NOK', 'NPR', 'NZD', 'PAB'],
        ...['PEN', 'PGK', 'PHP', 'PKR', 'PLN', 'QAR', 'RON', 'RSD', 'RUB'],
        ...['SAR', 'SBD', 'SCR', 'SDG', 'SEK', 'SGD', 'SHP', 'SLE', 'SOS'],
        ...['SRD', 'SSP', 'STN', 'SVC', 'SYP', 'SZL', 'THB', 'TJS', 'TMT'],
        ...['TOP', 'TRY', 'TTD', 'TWD', 'TZS', 'UAH', 'USD', 'UYU', 'UZS'],
        ...['VED', 'VES', 'WST', 'XCD', 'YER', 'ZAR', 'ZMW', 'ZWL'],
      ],
    ],
    [3, ['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND']],
    [4, ['UYW']],
  ];
  const currencies = codes.flatMap(([decimals, list]) =>
    list.map((code) => [code, decimals] as const),
  );

  it.each(currencies)('%s has %i decimals', (code, decimalPlaces) => {
    expect(Currency.fromISOCode(code)).toEqual({ code, decimalPlaces });
  });

  it('knows no other three letter code', () => {
    const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
    const known = letters
      .flatMap((a) => letters.flatMap((b) => letters.map((c) => a + b + c)))
      .filter((code) => {
        try {
          return Currency.fromISOCode(code);
        } catch {
          return false;
        }
      });
    expect(known).toEqual(currencies.map(([code]) => code).sort());
  });

  it.each(['eur', 'Eur', ' EUR ', '\teur\n'])('normalizes %j', (code) => {
    expect(Currency.fromISOCode(code)).toEqual(EUR);
  });

  it.each(['', ' ', 'EU', 'EURO', 'E UR', '978', '€', 'BTC', 'toString'])(
    'rejects %j',
    (code) => {
      expect(() => Currency.fromISOCode(code)).toThrow(InvalidCurrencyError);
      expect(() => Currency.fromISOCode(code)).toThrow(
        `Invalid currency code: "${code}"`,
      );
    },
  );
});

describe('errors', () => {
  it('have their own names and types', () => {
    expect(new InvalidCurrencyError('x')).toMatchObject({
      name: 'InvalidCurrencyError',
      message: 'x',
    });
    expect(new InvalidAmountError('x')).toMatchObject({
      name: INVALID,
      message: 'x',
    });
    expect(new AmbiguousAmountError('x')).toMatchObject({
      name: AMBIGUOUS,
      message: 'x',
    });
    // Callers that only handle invalid amounts handle ambiguous ones too.
    expect(new AmbiguousAmountError('x')).toBeInstanceOf(InvalidAmountError);
    expect(new InvalidAmountError('x')).not.toBeInstanceOf(
      AmbiguousAmountError,
    );
  });
});

describe('Money.from', () => {
  it.each([0, 1, -1, 12.34, 0.001, Number.MAX_SAFE_INTEGER])(
    'keeps the amount %s and the currency',
    (amount) => {
      const money = Money.from({ amount, currency: EUR });
      expect(money.amount).toBe(amount);
      expect(money.currency).toBe(EUR);
    },
  );

  it.each([NaN, Infinity, -Infinity])('rejects %s', (amount) => {
    expect(() => Money.from({ amount, currency: EUR })).toThrow(
      InvalidAmountError,
    );
  });
});

describe('Money.parse', () => {
  it('returns the amount with its currency', () => {
    const money = Money.parse({ text: '12.5', currency: EUR });
    expect(money).toBeInstanceOf(Money);
    expect(money.amount).toBe(12.5);
    expect(money.currency).toBe(EUR);
  });

  describe.each(AMOUNT_FORMATS)('with the format %s', (format) => {
    const grouping = format.charAt(1);
    const decimal = format.charAt(5);
    /** Rewrites "1_234.5", with _ for thousands, in the format. */
    const write = (text: string) =>
      text.replaceAll('.', decimal).replaceAll('_', grouping);

    it.each([
      ['0', 0],
      ['0.0', 0],
      ['5', 5],
      ['5.', 5],
      ['.5', 0.5],
      ['0.5', 0.5],
      ['0.05', 0.05],
      ['007', 7],
      ['007.5', 7.5],
      ['999', 999],
      ['1000', 1000],
      ['1_000', 1000],
      ['12_345', 12345],
      ['123_456', 123456],
      ['1_234_567', 1234567],
      ['1_234_567_890.12', 1234567890.12],
      ['1234567.89', 1234567.89],
      ['1.234', 1.234],
      ['1.2345', 1.2345],
      ['1.50000000', 1.5],
    ])('reads %s, positive and negative', (text, amount) => {
      expect(read(write(text), format)).toBe(amount);
      expect(read(`+${write(text)}`, format)).toBe(amount);
      // 0 - 0 is 0, but -0 is not
      expect(read(`-${write(text)}`, format)).toBe(0 - amount);
      expect(read(`\u2212${write(text)}`, format)).toBe(0 - amount);
      expect(read(` \t${write(text)}\n`, format)).toBe(amount);
    });

    it.each([
      ['two decimal separators', '1.2.3'],
      ['a group of two digits', '1_23'],
      ['a group of four digits', '1_2345'],
      ['a first group of four digits', '1234_567'],
      ['a first group that starts with zero', '0_123'],
      ['only some groups separated', '1234567_890'],
      ['Indian groups', '1_23_456'],
      ['thousands separators in a row', '1__234'],
      ['a final thousands separator', '1_234_.5'],
      ['thousands in the decimals', '1.234_567'],
    ])('rejects %s', (_, text) => {
      expect(read(write(text), format)).toBe(INVALID);
    });

    it('rejects the separators of the other formats', () => {
      for (const other of AMOUNT_FORMATS) {
        if (other !== format) expect(read(other, format)).toBe(INVALID);
      }
    });
  });

  describe('without a format', () => {
    it.each(AMOUNT_FORMATS)('reads %s, which has a single reading', (text) => {
      expect(read(text)).toBe(1234.56);
      expect(read(`-${text}`)).toBe(-1234.56);
    });

    it.each([
      ['123', 123],
      ['123.45', 123.45],
      ['-115,53', -115.53],
      ['0,123', 0.123],
      ['0.123', 0.123],
      ['1234,567', 1234.567],
      ['1234.567', 1234.567],
      ['1,2345', 1.2345],
      ['1 234', 1234],
      ["1'234", 1234],
      ['1,234,567', 1234567],
      ['1.234.567', 1234567],
    ])('reads %s', (text, amount) => {
      expect(read(text)).toBe(amount);
    });

    it.each(['1,234', '1.234', '-1,234', '+1.234', '12,500', '999.999'])(
      'rejects %s as ambiguous',
      (text) => {
        expect(read(text)).toBe(AMBIGUOUS);
      },
    );

    it('treats 1.000 as ambiguous whatever the currency', () => {
      for (const code of ['JPY', 'EUR', 'KWD']) {
        expect(read('1.000', undefined, code)).toBe(AMBIGUOUS);
      }
    });

    it('explains the possible readings', () => {
      expect(() => Money.parse({ text: '1,234', currency: EUR })).toThrow(
        'Ambiguous amount: "1,234". It can be read as 1234 or 1.234.',
      );
    });
  });

  it.each([
    ['no-break space', '\u00a0'],
    ['thin space', '\u2009'],
    ['narrow no-break space', '\u202f'],
  ])('reads a %s as a space', (_, space) => {
    expect(read(`1${space}234,56`, '1 234,56')).toBe(1234.56);
    expect(read(`${space}1${space}234.56${space}`)).toBe(1234.56);
  });

  it('reads a typographic apostrophe', () => {
    expect(read('1\u2019234.56', "1'234.56")).toBe(1234.56);
    expect(read('1\u2019234\u2019567')).toBe(1234567);
  });

  it.each([
    ...['', ' ', '\n', '+', '-', '\u2212', '.', ',', '-.', "'"],
    ...['abc', '12abc', 'abc12', 'NaN', 'Infinity', '-Infinity', 'null'],
    ...['1e999', '1e3', '1E3', '1e-2', '1.5e2'],
    ...['0x10', '0X1F', '0b11', '0o17', '10n', '1_000'],
    ...['--1', '+-1', '- 1', '1-', '1 -', '(1)', '1\u22122'],
    ...['£5', '5€', '5 EUR', '5%', '1/2', '1+1'],
    ...['1\n234', '1\t234', '1;5', '1:30', '\u0661\u0662'],
  ])('rejects %j in every format', (text) => {
    expect(read(text)).toBe(INVALID);
    for (const format of AMOUNT_FORMATS) {
      expect(read(text, format)).toBe(INVALID);
    }
  });

  it('quotes the text it rejects', () => {
    expect(() => Money.parse({ text: '1e999', currency: EUR })).toThrow(
      'Invalid amount: "1e999".',
    );
  });

  describe.each([
    ['JPY', 0],
    ['EUR', 2],
    ['KWD', 3],
    ['UYW', 4],
  ])('decimals of %s', (code, decimals) => {
    const format = '1.234,56';
    /** "-7,1111" with the given number of decimals. */
    const withDecimals = (count: number) =>
      count === 0 ? '-7' : `-7,${'1'.repeat(count)}`;

    it(`accepts up to ${decimals}`, () => {
      for (let count = 0; count <= decimals; count++) {
        const text = withDecimals(count);
        expect(read(text, format, code)).toBe(Number(text.replace(',', '.')));
      }
    });

    it('ignores zeros at the end', () => {
      expect(read(`${withDecimals(0)},000000`, format, code)).toBe(-7);
    });

    it('rejects more, without rounding', () => {
      const text = withDecimals(decimals + 1);
      expect(() =>
        Money.parse({ text, format, currency: Currency.fromISOCode(code) }),
      ).toThrow(
        `Invalid amount: "${text}". ${code} has ${decimals} decimal places.`,
      );
    });
  });

  it.each([
    ['9007199254740992', 9007199254740992],
    ['40000000000000.02', 40000000000000.02],
    ['-999999999999.99', -999999999999.99],
  ])('keeps %s exact', (text, amount) => {
    expect(read(text)).toBe(amount);
  });

  it.each([
    '9007199254740993',
    '70368744177664.01',
    '-70368744177664.01',
    '9'.repeat(400),
  ])('rejects %s, which a number cannot hold exactly', (text) => {
    expect(() => Money.parse({ text, currency: EUR })).toThrow(
      'It has too many digits to be exact.',
    );
  });
});
