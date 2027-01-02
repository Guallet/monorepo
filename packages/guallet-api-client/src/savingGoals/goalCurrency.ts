import type { SavingGoalDto } from './saving-goals.models';

/**
 * The currency of a goal with these accounts, and if they can't be added up.
 * Goals can mix currencies, after a bank sync for example, and keep their own
 * while their accounts stay the same.
 */
export function goalCurrency(
  goal: Pick<SavingGoalDto, 'accounts' | 'currency'> | null | undefined,
  accountIds: string[],
  accounts: { id: string; currency: string }[],
): { currency: string | null; isMixed: boolean } {
  const selected = accounts.filter(({ id }) => accountIds.includes(id));
  const currencies = new Set(
    selected.map(({ currency }) => currency.toUpperCase()),
  );
  const [first = null] = currencies;
  if (currencies.size === 1) return { currency: first, isMixed: false };
  // A goal can keep the ids of deleted accounts.
  const linked = accounts.filter(({ id }) => goal?.accounts.includes(id));
  const isUnchanged =
    linked.length === selected.length &&
    linked.every(({ id }) => accountIds.includes(id));
  return {
    currency: goal?.currency ?? first,
    isMixed: currencies.size > 1 && !isUnchanged,
  };
}
