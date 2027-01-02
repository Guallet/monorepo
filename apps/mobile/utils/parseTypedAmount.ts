import { parseAmount, type Currency } from '@guallet/money';

/**
 * Reads an amount typed in a form. Phones offer a comma or a point for the
 * decimals, depending on the region, and no thousands separator.
 *
 * @throws InvalidAmountError if it is not an amount, has more decimals than the
 * currency or has too many digits to be stored exactly
 */
export const parseTypedAmount = (text: string, currency?: Currency): number =>
  parseAmount(text.trim().replace(',', '.'), { format: '1,234.56', currency });
