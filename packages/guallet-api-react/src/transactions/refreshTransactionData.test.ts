import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { refreshTransactionData } from './refreshTransactionData';

const DEPENDENT_KEYS = [
  ['transactions'],
  ['transactions', 'filter', {}],
  ['transactions', 'transaction'],
  ['accounts-transactions', 'account'],
  ['accounts-charts', 'account'],
  ['budgets', {}],
  ['reports', 'money-flow', {}],
];

function cacheWith(keys: readonly unknown[][]) {
  const client = new QueryClient();
  for (const key of keys) client.setQueryData(key, {});
  return {
    client,
    isStale: (key: unknown[]) => client.getQueryState(key)?.isInvalidated,
  };
}

it('refreshes every list and total that depends on transactions', async () => {
  const { client, isStale } = cacheWith([...DEPENDENT_KEYS, ['categories']]);

  await refreshTransactionData(client);

  for (const key of DEPENDENT_KEYS) expect(isStale(key)).toBe(true);
  expect(isStale(['categories'])).toBe(false);
});

it('leaves out only the detail of a deleted transaction', async () => {
  const { client, isStale } = cacheWith(DEPENDENT_KEYS);

  await refreshTransactionData(client, { deletedId: 'transaction' });

  for (const key of DEPENDENT_KEYS) {
    expect(isStale(key)).toBe(key[1] !== 'transaction');
  }
});
