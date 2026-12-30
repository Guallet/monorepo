import type { PropertyDto } from '@guallet/api-client';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { primeQueryCache } from '../primeQueryCache';
import { startUserCacheScope } from '../userScopedMutation';
import {
  cacheSavedProperty,
  forgetDeletedProperty,
  PROPERTIES_QUERY_KEY,
} from './propertyCache';

const property = (amount: number, id = 'home') =>
  ({ id, currentValue: { amount, currency: 'GBP' } }) as PropertyDto;
const detailKey = [PROPERTIES_QUERY_KEY, 'home'];

/** A client with a detail and a list request that have not answered yet. */
function setup() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(detailKey, property(1));
  let answerDetail = (_property: PropertyDto) => {};
  let answerList = (_properties: PropertyDto[]) => {};
  const detail = queryClient.fetchQuery({
    queryKey: detailKey,
    queryFn: () =>
      new Promise<PropertyDto>((resolve) => (answerDetail = resolve)),
  });
  // As in useProperties: the list fills the cache of each property.
  const list = queryClient.fetchQuery({
    queryKey: [PROPERTIES_QUERY_KEY],
    queryFn: async ({ signal }) => {
      const properties = await new Promise<PropertyDto[]>(
        (resolve) => (answerList = resolve),
      );
      primeQueryCache(queryClient, signal, properties, ({ id }) => [
        PROPERTIES_QUERY_KEY,
        id,
      ]);
      return properties;
    },
  });
  const settled = Promise.allSettled([detail, list]);
  const answerOlderReads = async () => {
    answerDetail(property(1));
    answerList([property(1)]);
    await settled;
    await new Promise((resolve) => setTimeout(resolve));
  };
  return { queryClient, answerOlderReads };
}

describe('property cache', () => {
  it('keeps a saved property when older reads answer later', async () => {
    const { queryClient, answerOlderReads } = setup();

    await cacheSavedProperty(queryClient, property(2));
    await answerOlderReads();

    expect(queryClient.getQueryData(detailKey)).toEqual(property(2));
  });

  it('ends with the latest value when an older save answers last', async () => {
    const queryClient = new QueryClient();
    const observer = new QueryObserver(queryClient, {
      queryKey: detailKey,
      queryFn: async () => property(2),
      initialData: property(0),
      staleTime: Infinity,
    });
    const stopWatching = observer.subscribe(() => {});

    await cacheSavedProperty(queryClient, property(2));
    await cacheSavedProperty(queryClient, property(1));

    expect(observer.getCurrentResult().data).toEqual(property(2));
    stopWatching();
  });

  it('does not bring back a deleted property', async () => {
    const { queryClient, answerOlderReads } = setup();

    await forgetDeletedProperty(queryClient, 'home');
    await answerOlderReads();

    expect(queryClient.getQueryData(detailKey)).toBeUndefined();
  });

  it.each([
    [
      'saved',
      (queryClient: QueryClient) =>
        cacheSavedProperty(queryClient, property(2)),
    ],
    [
      'deleted',
      (queryClient: QueryClient) => forgetDeletedProperty(queryClient, 'home'),
    ],
  ])(
    "leaves the next user's cache alone when a property was being %s",
    async (_change, change) => {
      const { queryClient } = setup();

      const changing = change(queryClient);
      // The user signs out, and another one signs in, during the cancellation.
      startUserCacheScope(queryClient);
      queryClient.clear();
      const next = property(3);
      queryClient.setQueryData(detailKey, next);
      queryClient.setQueryData([PROPERTIES_QUERY_KEY], [next]);
      await changing;

      expect(queryClient.getQueryData(detailKey)).toBe(next);
      expect(
        queryClient.getQueryState([PROPERTIES_QUERY_KEY])?.isInvalidated,
      ).toBe(false);
    },
  );

  it('leaves the requests of other properties alone', async () => {
    const { queryClient } = setup();
    let answer = (_property: PropertyDto) => {};
    const other = queryClient.fetchQuery({
      queryKey: [PROPERTIES_QUERY_KEY, 'flat'],
      queryFn: () => new Promise<PropertyDto>((resolve) => (answer = resolve)),
    });

    await cacheSavedProperty(queryClient, property(2));
    answer(property(3, 'flat'));

    await expect(other).resolves.toEqual(property(3, 'flat'));
  });
});
