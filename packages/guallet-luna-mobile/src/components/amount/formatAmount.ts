/** Keeps the sign, and shows an unknown saved currency by its code. */
export function formatAmount(
  amount: number,
  currencyCode: string,
  locale = 'en-GB',
  maximumFractionDigits?: number,
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode,
      currencyDisplay: 'narrowSymbol',
      maximumFractionDigits,
      // Spanish leaves 1234 ungrouped by default, and totals do not.
      useGrouping: true,
    }).format(amount);
  } catch (error) {
    // Intl refuses a code that is not three letters.
    if (!(error instanceof RangeError)) throw error;
    return `${amount} ${currencyCode}`;
  }
}
