import { subtractExact } from 'src/utils/exact-decimal';

/** More than any currency's smallest unit; anything beyond is float noise. */
const MAX_DECIMALS = 8;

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

  const difference = subtractExact(next.balance, previous.balance);
  // Adding 0 turns -0 into 0.
  return Number(difference.toFixed(MAX_DECIMALS)) + 0;
}
