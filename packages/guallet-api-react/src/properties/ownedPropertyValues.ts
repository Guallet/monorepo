import type { MoneyDto, PropertyDto } from '@guallet/api-client';

/**
 * What the user's properties add to their net worth: the value of each one
 * still owned. Their mortgages are accounts, so the debt already counts there.
 */
export function ownedPropertyValues(
  properties: readonly PropertyDto[],
): MoneyDto[] {
  return properties
    .filter((property) => property.saleDate === null)
    .map((property) => property.currentValue);
}
