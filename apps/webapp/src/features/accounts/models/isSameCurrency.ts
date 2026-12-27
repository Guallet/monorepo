/** Ignores case, as the API does: an account can have `gbp` stored. */
export function isSameCurrency(a: string, b: string): boolean {
  return a.toUpperCase() === b.toUpperCase();
}
