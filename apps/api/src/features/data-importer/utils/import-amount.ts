import { type AmountFormat, type Currency, Money } from 'src/utils/Money';
import { JsonNumber } from './json-amounts';

/** JavaScript and JSON always write numbers with a point and without grouping. */
const NUMBER_FORMAT: AmountFormat = '1,234.56';

/**
 * Parses the amount of an imported transaction. Text follows the format the
 * user chose for the import, if any.
 *
 * @throws InvalidAmountError if it's not an exact amount of the currency
 */
export function parseImportAmount(
  value: unknown,
  currency: Currency,
  format?: AmountFormat,
): number {
  if (typeof value === 'number' || value instanceof JsonNumber) {
    return Money.parse({
      text: value instanceof JsonNumber ? value.source : String(value),
      currency,
      format: NUMBER_FORMAT,
    }).amount;
  }
  return Money.parse({
    text: typeof value === 'string' ? value : '',
    currency,
    format,
  }).amount;
}

/**
 * Parses an OFX amount. OFX allows a point or a comma for the decimals, and no
 * thousands separators, so "1,234" is always 1.234.
 *
 * @throws InvalidAmountError if it's not an exact amount of the currency
 */
export function parseOfxAmount(
  value: string | null,
  currency: Currency,
): number {
  return Money.parse({
    text: (value ?? '').replace(',', '.'),
    currency,
    format: NUMBER_FORMAT,
  }).amount;
}
