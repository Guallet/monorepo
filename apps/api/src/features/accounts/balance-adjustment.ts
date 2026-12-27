/** More than any currency's smallest unit; anything beyond is float noise. */
const MAX_DECIMALS = 8;

function decimalsOf(amount: number | string): number {
  // Small numbers are written with an exponent: 0.00000015 is '1.5e-7'.
  const [digits, exponent = '0'] = String(amount).split('e');
  const decimals = (digits.split('.')[1]?.length ?? 0) - Number(exponent);
  return Math.min(Math.max(decimals, 0), MAX_DECIMALS);
}

/**
 * The transaction amount that explains a change of balance. Positive amounts are
 * money in, so a higher balance is a positive amount.
 *
 * Returns 0 when there is nothing to record: the balance is the same, or the
 * currency changed too. Balances in two currencies have no difference without an
 * exchange rate, and changing the currency moves no money.
 */
export function balanceAdjustment(
  // PostgreSQL decimals arrive as strings.
  previous: { balance: number | string; currency: string },
  next: { balance: number; currency: string },
): number {
  if (previous.currency.toUpperCase() !== next.currency.toUpperCase()) return 0;

  // Subtracting floats leaves noise: 100.3 - 100.1 is 0.20000000000000284. The
  // difference never has more decimals than the balances, in any currency.
  const decimals = Math.max(
    decimalsOf(previous.balance),
    decimalsOf(next.balance),
  );
  const difference = next.balance - Number(previous.balance);
  // Adding 0 turns -0 into 0.
  return Number(difference.toFixed(decimals)) + 0;
}
