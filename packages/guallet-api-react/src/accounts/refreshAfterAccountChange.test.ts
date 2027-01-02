import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { refreshAfterAccountChange } from './refreshAfterAccountChange';

it('refreshes what depends on a balance, and nothing else', async () => {
  const queryClient = new QueryClient();
  const affected = [
    ['accounts'],
    ['accounts', 'account'],
    ['accounts-charts', 'account'],
    ['accounts-transactions', 'account'],
    ['budgets'],
    ['properties'],
    ['reports', 'cashflow'],
    ['savingGoals'],
    ['transactions', 'list'],
  ];
  for (const key of [...affected, ['categories']]) {
    queryClient.setQueryData(key, []);
  }

  await refreshAfterAccountChange(queryClient);

  const isStale = (key: string[]) =>
    queryClient.getQueryState(key)?.isInvalidated;
  expect(affected.filter((key) => !isStale(key))).toEqual([]);
  expect(isStale(['categories'])).toBe(false);
});
