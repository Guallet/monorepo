/**
 * Formats a value such as 12.34 as a percentage: "12.3%". It has one decimal
 * unless `digits` says otherwise.
 */
export function formatPercentage(
  value: number,
  locale: string,
  digits: { min: number; max: number } = { min: 1, max: 1 },
): string {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: digits.min,
    maximumFractionDigits: digits.max,
  }).format(value / 100);
}
