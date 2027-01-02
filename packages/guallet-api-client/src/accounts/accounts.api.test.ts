import { describe, expect, it, vi } from 'vitest';
import type { GualletClientImpl } from './../GualletClient';
import { AccountsApi } from './accounts.api';

const get = vi.fn(async () => []);
const api = new AccountsApi({ get } as unknown as GualletClientImpl);

describe('getAccountTransactions', () => {
  it.each([
    [undefined, ''],
    [{}, ''],
    [{ startDate: new Date(2026, 9, 1) }, '?startDate=2026-10-01'],
    [{ endDate: new Date(2026, 9, 31, 23) }, '?endDate=2026-10-31'],
    [
      { startDate: new Date(2026, 9, 1), endDate: new Date(2026, 9, 31) },
      '?startDate=2026-10-01&endDate=2026-10-31',
    ],
  ])('sends %j as "%s"', async (range, query) => {
    await api.getAccountTransactions('a1', range);
    expect(get).toHaveBeenLastCalledWith({
      path: `accounts/a1/transactions${query}`,
    });
  });
});
