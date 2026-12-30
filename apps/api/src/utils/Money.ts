/**
 * The parts of `@guallet/money` the API needs. That package has no build that
 * Node.js can load, so keep these currencies, formats and rules in step with it.
 */

/** ISO 4217 codes by their number of decimals. */
const CURRENCY_CODES_BY_DECIMALS: Record<number, string> = {
  0: 'BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX VND VUV XAF XDR XOF XPF XSU XUA',
  2:
    'AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BMD BND BOB BRL ' +
    'BSD BTN BWP BYN BZD CAD CDF CHF CNY COP CRC CUC CUP CVE CZK DKK DOP DZD ' +
    'EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GTQ GYD HKD HNL HTG HUF IDR ' +
    'ILS INR IRR JMD KES KGS KHR KPW KYD KZT LAK LBP LKR LRD LSL MAD MDL MGA ' +
    'MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD PAB ' +
    'PEN PGK PHP PKR PLN QAR RON RSD RUB SAR SBD SCR SDG SEK SGD SHP SLE SOS ' +
    'SRD SSP STN SVC SYP SZL THB TJS TMT TOP TRY TTD TWD TZS UAH USD UYU UZS ' +
    'VED VES WST XCD YER ZAR ZMW ZWL',
  3: 'BHD IQD JOD KWD LYD OMR TND',
  4: 'UYW',
};

const DECIMALS_BY_CURRENCY = new Map(
  Object.entries(CURRENCY_CODES_BY_DECIMALS).flatMap(([decimals, codes]) =>
    codes.split(' ').map((code) => [code, Number(decimals)] as const),
  ),
);

/** Ways of writing amounts, named after how each writes the same number. */
export const AMOUNT_FORMATS = [
  '1,234.56',
  '1.234,56',
  '1 234,56',
  '1 234.56',
  "1'234.56",
] as const;

export type AmountFormat = (typeof AMOUNT_FORMATS)[number];

export class InvalidCurrencyError extends Error {
  readonly name = 'InvalidCurrencyError';
}

export class InvalidAmountError extends TypeError {
  readonly name: string = 'InvalidAmountError';
}

/** The text can be read as different amounts: "1,234" is 1234 or 1.234. */
export class AmbiguousAmountError extends InvalidAmountError {
  readonly name = 'AmbiguousAmountError';
}

export class Currency {
  private constructor(
    readonly code: string,
    readonly decimalPlaces: number,
  ) {}

  /** @throws InvalidCurrencyError if it's not an ISO 4217 code */
  static fromISOCode(code: string): Currency {
    const normalizedCode = code.trim().toUpperCase();
    const decimalPlaces = DECIMALS_BY_CURRENCY.get(normalizedCode);
    if (decimalPlaces === undefined) {
      throw new InvalidCurrencyError(
        `Invalid currency code: "${code}". Must be a valid ISO 4217 code.`,
      );
    }
    return new Currency(normalizedCode, decimalPlaces);
  }
}

export class Money {
  private constructor(
    readonly amount: number,
    readonly currency: Currency,
  ) {}

  /** @throws InvalidAmountError if the amount is not finite */
  static from({
    amount,
    currency,
  }: {
    amount: number;
    currency: Currency;
  }): Money {
    if (!Number.isFinite(amount)) {
      throw new InvalidAmountError(`Invalid amount: ${amount}.`);
    }
    return new Money(amount, currency);
  }

  /**
   * Parses an amount written as text, such as a cell of a CSV file, like
   * `parseAmount` in `@guallet/money`. Thousands separators are optional, but
   * have to be in the right places. Hexadecimal, exponents, currency symbols
   * and any other text are rejected.
   *
   * @throws AmbiguousAmountError if no format is given and the text can be read
   * as different amounts
   * @throws InvalidAmountError if the text is not an amount, has more decimals
   * than the currency, or is too large to be represented exactly
   */
  static parse({
    text,
    currency,
    format,
  }: {
    text: string;
    currency: Currency;
    format?: AmountFormat;
  }): Money {
    const normalizedText = text
      .trim()
      .replace(/[\u00a0\u2009\u202f]/g, ' ')
      .replace(/\u2019/g, "'")
      .replace(/^\u2212/, '-');

    const formats: readonly AmountFormat[] = format ? [format] : AMOUNT_FORMATS;
    const readings = new Set(
      formats
        .map((candidate) => toDecimalText(normalizedText, candidate))
        .filter((reading) => reading !== null),
    );
    if (readings.size > 1) {
      throw new AmbiguousAmountError(
        `Ambiguous amount: "${text}". It can be read as ${[...readings].join(' or ')}.`,
      );
    }
    const [decimalText] = readings;
    if (decimalText === undefined) {
      throw new InvalidAmountError(`Invalid amount: "${text}".`);
    }

    const decimals = decimalText.split('.')[1]?.length ?? 0;
    if (decimals > currency.decimalPlaces) {
      throw new InvalidAmountError(
        `Invalid amount: "${text}". ${currency.code} has ${currency.decimalPlaces} decimal places.`,
      );
    }
    // Adding 0 turns -0 into 0
    const amount = Number(decimalText) + 0;
    // Numbers with many digits can be stored as a different amount
    if (String(amount) !== decimalText.replace(/^-0$/, '0')) {
      throw new InvalidAmountError(
        `Invalid amount: "${text}". It has too many digits to be exact.`,
      );
    }
    return Money.from({ amount, currency });
  }
}

/**
 * Rewrites an amount as a plain decimal without trailing zeros, "-1234.5", or
 * returns null if it doesn't follow the format.
 */
function toDecimalText(text: string, format: AmountFormat): string | null {
  const grouping = format.charAt(1);
  const decimal = format.charAt(5);
  const match = new RegExp(
    `^([+-]?)(\\d*|[1-9]\\d{0,2}(?:[${grouping}]\\d{3})+)(?:[${decimal}](\\d*))?$`,
  ).exec(text);
  if (!match) return null;

  const [, sign, integer, fraction = ''] = match;
  if (integer === '' && fraction === '') return null;

  const integerDigits =
    integer.replaceAll(grouping, '').replace(/^0+(?=\d)/, '') || '0';
  const fractionDigits = trimTrailingZeros(fraction);
  return (
    (sign === '-' ? '-' : '') +
    integerDigits +
    (fractionDigits ? `.${fractionDigits}` : '')
  );
}

function trimTrailingZeros(digits: string): string {
  let end = digits.length;
  while (digits.charAt(end - 1) === '0') end--;
  return digits.slice(0, end);
}
