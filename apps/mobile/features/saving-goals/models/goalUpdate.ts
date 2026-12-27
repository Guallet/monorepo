import { endOfPreferenceDay } from '@/utils/formatPreferenceDate';

interface OptionalGoalFields {
  description: string;
  /** Any time on the chosen day, in the device's time zone. */
  targetDate: Date | null;
}

/** The end of the chosen day as the API stores it, or null without a date. */
export function goalDeadline(targetDate: Date | null): Date | null {
  return targetDate && endOfPreferenceDay(targetDate);
}

/**
 * The optional fields of an update: only those that differ from what the form
 * loaded, so that saving something else doesn't undo a change made on another
 * device. An empty description or a null date removes it.
 */
export function editedGoalFields(
  value: OptionalGoalFields,
  loaded: OptionalGoalFields,
): Partial<OptionalGoalFields> {
  const description = value.description.trim();
  const targetDate = goalDeadline(value.targetDate);
  return {
    ...(description !== loaded.description.trim() && { description }),
    ...(targetDate?.getTime() !==
      goalDeadline(loaded.targetDate)?.getTime() && {
      targetDate,
    }),
  };
}
