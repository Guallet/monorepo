import type { GualletClient } from '@guallet/api-client';
import { GualletClientProvider } from '@guallet/api-react';
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import type { ElementType, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Text: 'text',
  View: 'view',
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return { useTheme: () => DefaultTheme };
});
vi.mock('@/features/settings/useMobileUserPreferences', () => ({
  useMobileUserPreferences: () => ({ defaultCurrency: 'GBP' }),
}));

import { WealthCard } from './WealthCard';

const gbp = (amount: number) => ({ amount, currency: 'GBP' });
const account = { id: 'a', currency: 'GBP', balance: gbp(100) };
const home = { id: 'home', saleDate: null, currentValue: gbp(200000) };
const getAccounts = vi.fn();
const getProperties = vi.fn();
const loadTransactions = vi.fn();
const period = {
  label: 'Last month',
  startDate: new Date(2027, 0, 1),
  endDate: new Date(2027, 0, 31),
};
const api = {
  accounts: { getAll: getAccounts },
  transactions: { loadTransactions },
  properties: { getAll: getProperties },
} as unknown as GualletClient;

let renderer: ReactTestRenderer;
let queryClient: QueryClient;

/** Lets React and the queries work until the assertion holds, or fails. */
const until = (assertion: () => void) =>
  vi.waitFor(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve));
    });
    assertion();
  });
const text = () =>
  renderer.root
    .findAllByType('text' as unknown as ElementType)
    .map((node) => [node.props.children as ReactNode].flat(2).join(''))
    .join('\n');

function render() {
  act(() => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <GualletClientProvider client={api}>
          <WealthCard period={period} />
        </GualletClientProvider>
      </QueryClientProvider>,
    );
  });
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  getAccounts.mockReset().mockResolvedValue([account]);
  getProperties.mockReset().mockResolvedValue([home]);
  loadTransactions.mockReset().mockResolvedValue({
    meta: { totals: [{ currency: 'GBP', income: 50, spending: 80.5 }] },
    transactions: [],
  });
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
});
afterEach(() => {
  act(() => renderer.unmount());
  queryClient.clear();
  onlineManager.setOnline(true);
});

describe('WealthCard', () => {
  it('adds the properties still owned to the balances', async () => {
    getProperties.mockResolvedValue([
      home,
      { id: 'sold', saleDate: '2020-01-01', currentValue: gbp(5) },
    ]);
    render();
    await until(() => expect(text()).toContain('200,100.00'));
  });

  it('shows the net cashflow of the period', async () => {
    render();
    await until(() => expect(text()).toContain('↓'));
    expect(text()).toContain('30.50');
    expect(text()).toContain('net cashflow · Last month');
    expect(loadTransactions).toHaveBeenCalledWith(
      expect.objectContaining({
        startDate: period.startDate,
        endDate: period.endDate,
        includeTotals: true,
      }),
    );
  });

  it('says so when the properties fail to load', async () => {
    getProperties.mockRejectedValue(new Error('offline'));
    render();
    await until(() =>
      expect(text()).toContain('Couldn’t load your properties'),
    );
    expect(text()).toContain('100.00');
  });

  it('shows no total when the accounts fail to load', async () => {
    getAccounts.mockRejectedValue(new Error('offline'));
    render();
    await until(() => expect(text()).toContain('Couldn’t load your accounts'));
    expect(text()).not.toContain('200,000.00');
  });

  it('shows no total when the accounts were never requested', async () => {
    queryClient.setQueryData(['properties'], [home]);
    onlineManager.setOnline(false);
    render();
    await until(() => expect(text()).toContain('Couldn’t load your accounts'));
    expect(text()).not.toContain('200,000.00');
  });

  it('shows the total of a user without accounts', async () => {
    getAccounts.mockResolvedValue([]);
    render();
    await until(() => expect(text()).toContain('200,000.00'));
    expect(text()).not.toContain('Couldn’t load');
  });
});
