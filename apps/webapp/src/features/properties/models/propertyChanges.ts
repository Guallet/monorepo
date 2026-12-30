import type { MoneyDto, UpdatePropertyRequest } from '@guallet/api-client';

/** Everything the property form edits. */
export type PropertyFields = Required<
  Omit<UpdatePropertyRequest, 'saleDate' | 'salePrice'>
>;

const isSameMoney = (a: MoneyDto | null, b: MoneyDto | null) =>
  a?.amount === b?.amount && a?.currency === b?.currency;

const isSameSet = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/**
 * The fields that differ between the form as it was opened and as it is saved.
 * Sending the others would undo what was changed elsewhere in the meantime,
 * such as a mortgage linked in another tab.
 */
export function propertyChanges(
  opened: PropertyFields,
  saved: PropertyFields,
): UpdatePropertyRequest {
  const changes: UpdatePropertyRequest = {};
  if (saved.name !== opened.name) changes.name = saved.name;
  if (saved.address !== opened.address) changes.address = saved.address;
  if (saved.notes !== opened.notes) changes.notes = saved.notes;
  if (saved.purchaseDate !== opened.purchaseDate) {
    changes.purchaseDate = saved.purchaseDate;
  }
  if (!isSameMoney(saved.purchasePrice, opened.purchasePrice)) {
    changes.purchasePrice = saved.purchasePrice;
  }
  if (!isSameMoney(saved.purchaseCosts, opened.purchaseCosts)) {
    changes.purchaseCosts = saved.purchaseCosts;
  }
  if (!isSameSet(saved.mortgageIds, opened.mortgageIds)) {
    changes.mortgageIds = saved.mortgageIds;
  }
  return changes;
}
