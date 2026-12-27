/**
 * The `description` of an update: absent unless the user changed it, so that
 * saving something else doesn't undo an edit made on another device. An empty
 * string removes the description.
 */
export function descriptionUpdate(
  value: string,
  initial: string,
): { description?: string } {
  const description = value.trim();
  if (value === initial || description === initial) return {};
  return { description };
}
