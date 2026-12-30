import { ValidateBy } from 'class-validator';

/** The furthest time zone ahead of UTC, where a day starts first. */
const MAX_UTC_OFFSET_MS = 14 * 60 * 60 * 1000;

/** Whether the value is a real calendar day written as `YYYY-MM-DD`. */
export function isCalendarDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^[12]\d{3}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

/** Whether the day hasn't started anywhere in the world yet. */
export function isFutureDay(day: string): boolean {
  const latestToday = new Date(Date.now() + MAX_UTC_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
  return day > latestToday;
}

/** For request properties that hold a day without a time: `YYYY-MM-DD`. */
export const IsCalendarDay = () =>
  ValidateBy({
    name: 'isCalendarDay',
    validator: {
      validate: isCalendarDay,
      defaultMessage: (args) =>
        `${args?.property} must be a day in YYYY-MM-DD format`,
    },
  });
