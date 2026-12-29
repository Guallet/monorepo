/**
 * A number input's value while the user types can be a partial string such
 * as "-" or "". Previews use this to show 0 instead of failing to format it.
 */
export function toFiniteAmount(value: number | string): number {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}
