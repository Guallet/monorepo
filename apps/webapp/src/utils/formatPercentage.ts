/**
 * Formats a value such as 12.34 as a percentage: "12.3%". It has one decimal
 * unless the options say otherwise.
 */
export function formatPercentage(
  value: number,
  locale: string,
  { min = 1, max = 1 }: { min?: number; max?: number } = {},
): string {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  }).format(value / 100);
}
