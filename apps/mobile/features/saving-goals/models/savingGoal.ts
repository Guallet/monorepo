import type { SavingGoalDto } from '@guallet/api-client';
import { Currency } from '@guallet/money';
import { formatMoney } from '../../../utils/formatMoney';

export function formatGoalAmount(amount: number, currency?: string | null) {
  return formatMoney(amount, currency ?? 'GBP', { locale: 'en-GB' });
}

export function goalProgress(goal: SavingGoalDto) {
  return Math.min(100, Math.max(0, goal.progressPercentage));
}

export function goalStatus(goal: SavingGoalDto) {
  if (goal.isCompleted) return 'Complete';
  if (goal.isOverdue) return 'Overdue';
  return null;
}

export type GoalFormValues = {
  name: string;
  targetAmount: string;
  accountIds: string[];
  currency: string | null;
  /** The accounts can't be added up. */
  isMixed?: boolean;
  targetDate: Date | null;
};

export function availableGoalAccountIds(
  selectedIds: string[],
  accounts: { id: string }[],
): string[] {
  const availableIds = new Set(accounts.map((account) => account.id));
  return selectedIds.filter((id) => availableIds.has(id));
}

/**
 * The currency of a goal with these accounts. Older goals can mix currencies,
 * and keep their own while their accounts stay the same.
 */
export function goalCurrency(
  goal: Pick<SavingGoalDto, 'accounts' | 'currency'> | null | undefined,
  accountIds: string[],
  accounts: { id: string; currency: string }[],
): { currency: string | null; isMixed: boolean } {
  const currencies = new Set(
    accounts
      .filter(({ id }) => accountIds.includes(id))
      .map(({ currency }) => currency.toUpperCase()),
  );
  const [first = null] = currencies;
  if (currencies.size === 1) return { currency: first, isMixed: false };
  const linked = availableGoalAccountIds(goal?.accounts ?? [], accounts);
  const isUnchanged =
    linked.length === accountIds.length &&
    linked.every((id) => accountIds.includes(id));
  return {
    currency: goal?.currency ?? first,
    isMixed: currencies.size > 1 && !isUnchanged,
  };
}

export function validateGoal(values: GoalFormValues) {
  const errors: {
    name?: string;
    targetAmount?: string;
    accountIds?: string;
    targetDate?: string;
  } = {};
  const amountText = values.targetAmount.trim().replace(',', '.');
  const amount = Number(amountText);
  if (!values.name.trim()) errors.name = 'Enter a goal name.';
  if (
    !/^\d+(?:\.\d+)?$/.test(amountText) ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    errors.targetAmount = 'Enter an amount above zero.';
  } else if (values.currency) {
    let decimalPlaces: number;
    try {
      decimalPlaces = Currency.fromISOCode(values.currency).decimalPlaces;
    } catch {
      errors.accountIds = 'Select accounts with a supported currency.';
      return { amount, errors, valid: false };
    }
    const fractionDigits = amountText.split('.')[1]?.length ?? 0;
    if (fractionDigits > decimalPlaces) {
      errors.targetAmount = `Enter no more than ${decimalPlaces} decimal places for ${values.currency}.`;
    }
  }
  if (values.accountIds.length === 0) {
    errors.accountIds = 'Select at least one account.';
  }
  if (values.isMixed) {
    errors.accountIds = 'Select accounts in the same currency.';
  }
  if (values.targetDate && Number.isNaN(values.targetDate.getTime())) {
    errors.targetDate = 'Select a valid date.';
  }
  return { amount, errors, valid: Object.keys(errors).length === 0 };
}
