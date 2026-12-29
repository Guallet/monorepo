import dayjs from 'dayjs';

/** Mantine date inputs give `YYYY-MM-DD` strings, or null when cleared. */
export type GoalDate = Date | string | null;

export function isSameGoalDate(a: GoalDate, b: GoalDate): boolean {
  if (a === null || b === null) return a === b;
  return dayjs(a).isSame(b, 'day');
}

/**
 * The `targetDate` of an update: absent unless the user changed it, so that a
 * goal without a date keeps none. Null removes the date.
 */
export function targetDateUpdate(
  value: GoalDate,
  initial: GoalDate,
): { targetDate?: Date | null } {
  if (isSameGoalDate(value, initial)) return {};
  return { targetDate: value === null ? null : dayjs(value).toDate() };
}
