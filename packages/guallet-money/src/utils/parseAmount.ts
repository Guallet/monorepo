import { AmbiguousAmountError, InvalidAmountError } from '../errors';
import type { Currency } from '../models/Currency';

/**
 * The ways of writing amounts that `parseAmount` reads, each named after how it
 * writes the same number.
 */
export const AMOUNT_FORMATS = [
  '1,234.56',
  '1.234,56',
  '1 234,56',
  '1 234.56',
  "1'234.56",
] as const;

export type AmountFormat = (typeof AMOUNT_FORMATS)[number];

export interface ParseAmountOptions {
  /**
   * How the text writes decimals and thousands. Without it, only amounts that
   * mean the same in every format that can read them are accepted.
   */
  format?: AmountFormat;
  /** Rejects amounts with more decimals than this currency has. */
  currency?: Currency;
}

/**
 * Parses an amount written as text, such as a cell of a CSV file. Thousands
 * separators are optional, but have to be in the right places. Hexadecimal,
 * exponents, currency symbols and any other text are rejected.
 *
 * @throws AmbiguousAmountError if no format is given and the text can be read
 * as different amounts: "1,234" is 1234 or 1.234
 * @throws InvalidAmountError if the text is not an amount, has more decimals
 * than the currency, or is too large to be represented exactly
 */
export function parseAmount(
  text: string,
  { format, currency }: ParseAmountOptions = {},
): number {
  const normalizedText = text
    .trim()
    .replace(/[\u00a0\u2009\u202f]/g, ' ')
    .replace(/\u2019/g, "'")
    .replace(/^\u2212/, '-');

  const formats = format ? [format] : AMOUNT_FORMATS;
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
  if (currency && decimals > currency.decimalPlaces) {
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
  return amount;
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
