/**
 * The linked accounts that still exist. A goal can hold the id of an account
 * that was deleted, which the form can't show, so nobody could unselect it.
 */
export function availableGoalAccountIds(
  selectedIds: string[],
  accounts: { id: string }[],
): string[] {
  const availableIds = new Set(accounts.map(({ id }) => id));
  return selectedIds.filter((id) => availableIds.has(id));
}
