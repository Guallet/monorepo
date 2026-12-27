/** More than any currency's smallest unit; anything beyond is float noise. */
const MAX_DECIMALS = 8;

/** An amount as an exact integer: '1.50' is 150 with 2 decimals. */
function parse(amount: number | string) {
  // Small numbers are written with an exponent: 0.00000015 is '1.5e-7'.
  const [digits, exponent = '0'] = String(amount).split('e');
  const [whole, fraction = ''] = digits.split('.');
  return {
    units: BigInt(whole + fraction),
    decimals: fraction.length - Number(exponent),
  };
}

/** `a - b` without the error of subtracting floats: 100.3 - 100.1 is 0.2. */
function subtract(a: number | string, b: number | string): number {
  const [left, right] = [parse(a), parse(b)];
  const decimals = Math.max(left.decimals, right.decimals);
  const scale = (value: typeof left) =>
    value.units * 10n ** BigInt(decimals - value.decimals);
  return Number(`${scale(left) - scale(right)}e${-decimals}`);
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

  const difference = subtract(next.balance, previous.balance);
  // Adding 0 turns -0 into 0.
  return Number(difference.toFixed(MAX_DECIMALS)) + 0;
}
