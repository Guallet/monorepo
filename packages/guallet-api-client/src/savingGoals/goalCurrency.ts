import type { SavingGoalDto } from './saving-goals.models';

/**
 * The currency of a goal with these accounts, and if they can't be added up.
 *
 * Goals can mix currencies, after a bank sync for example. As in the API, those
 * keep their own while their accounts stay the same, and can unlink some while
 * another one in their currency remains.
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
  const keepsCurrency =
    !!goal &&
    selected.every(({ id }) => goal.accounts.includes(id)) &&
    (selected.length === linked.length || currencies.has(goal.currency));
  return {
    currency: goal?.currency ?? first,
    isMixed: currencies.size > 1 && !keepsCurrency,
  };
}
