/** Keeps the sign, and shows an unknown saved currency by its code. */
export function formatAmount(
  amount: number,
  currencyCode: string,
  locale = 'en-GB',
): string {
  try {
    const options: Intl.NumberFormatOptions = {
      style: 'currency',
      currency: currencyCode,
      currencyDisplay: 'narrowSymbol',
    };
    const formatter = new Intl.NumberFormat(locale, options);
    const text = formatter.format(amount);
    if (!text.includes(currencyCode.toUpperCase())) return text;
    // Without a symbol, Intl may not know the code. It then assumes two
    // decimals, which would show 0.0015 BTC as nothing.
    if (formatter.resolvedOptions().maximumFractionDigits !== 2) return text;
    return new Intl.NumberFormat(locale, {
      ...options,
      maximumFractionDigits: 8,
    }).format(amount);
  } catch (error) {
    // Intl refuses a code that is not three letters.
    if (!(error instanceof RangeError)) throw error;
    return `${amount} ${currencyCode}`;
  }
}
