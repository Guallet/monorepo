interface OptionalGoalFields {
  description: string;
  targetDate: Date | null;
}

/**
 * The optional fields of an update: only those that the user edited, so that
 * saving something else doesn't undo a change made on another device or move an
 * unchanged date to another day. An empty description or a null date removes
 * it.
 */
export function editedGoalFields(
  { description, targetDate }: OptionalGoalFields,
  isEdited: (field: keyof OptionalGoalFields) => boolean,
): Partial<OptionalGoalFields> {
  return {
    ...(isEdited('description') && { description: description.trim() }),
    ...(isEdited('targetDate') && { targetDate }),
  };
}
