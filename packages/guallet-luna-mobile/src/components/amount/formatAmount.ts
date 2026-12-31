import { InvalidCurrencyError, Money } from '@guallet/money';

/** The app is only in English for now. */
const LOCALE = 'en-GB';

/** Keeps the sign, and shows an unknown saved currency by its code. */
export function formatAmount(amount: number, currencyCode: string): string {
  try {
    return Money.fromCurrencyCode({ amount, currencyCode }).format(LOCALE);
  } catch (error) {
    if (!(error instanceof InvalidCurrencyError)) throw error;
    return `${amount} ${currencyCode}`;
  }
}
