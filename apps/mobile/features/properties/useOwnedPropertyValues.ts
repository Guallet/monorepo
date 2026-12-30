import { useMemo } from 'react';
import { ownedPropertyValues, useProperties } from '@guallet/api-react';

/** What the properties of the user add to their net worth. */
export function useOwnedPropertyValues() {
  const { properties, isLoading, isPending, isError, isRefetching, refetch } =
    useProperties();
  const propertyValues = useMemo(
    () => ownedPropertyValues(properties),
    [properties],
  );

  return {
    propertyValues,
    isLoading,
    /** Failed, or not even requested because the phone is offline. */
    mayBeIncomplete: isError || (isPending && !isLoading),
    isRefetching,
    refetch,
  };
}
