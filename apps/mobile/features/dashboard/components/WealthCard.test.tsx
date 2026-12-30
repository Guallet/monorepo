import type { GualletClient } from '@guallet/api-client';
import { GualletClientProvider } from '@guallet/api-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ElementType, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Text: 'text',
  View: 'view',
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock('../hooks/useDashboardDateRange', () => {
  const range = { startDate: new Date(), endDate: new Date() };
  return { useDashboardDateRange: () => range };
});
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
const getProperties = vi.fn();
const api = {
  accounts: {
    getAll: async () => [{ id: 'a', currency: 'GBP', balance: gbp(100) }],
    getAccountChartData: () => new Promise(() => {}),
  },
  properties: { getAll: getProperties },
} as unknown as GualletClient;

let renderer: ReactTestRenderer;
let queryClient: QueryClient;

async function renderText() {
  act(() => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <GualletClientProvider client={api}>
          <WealthCard monthDeltas={null} />
        </GualletClientProvider>
      </QueryClientProvider>,
    );
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
  });
  return renderer.root
    .findAllByType('text' as unknown as ElementType)
    .map((node) => [node.props.children as ReactNode].flat(2).join(''))
    .join('\n');
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
});
afterEach(() => {
  act(() => renderer.unmount());
  queryClient.clear();
});

describe('WealthCard', () => {
  it('adds the properties still owned to the balances', async () => {
    getProperties.mockResolvedValue([
      { id: 'home', saleDate: null, currentValue: gbp(200000) },
      { id: 'sold', saleDate: '2020-01-01', currentValue: gbp(5) },
    ]);
    expect(await renderText()).toContain('200,100.00');
  });

  it('says so when the properties fail to load', async () => {
    getProperties.mockRejectedValue(new Error('offline'));
    const text = await renderText();
    expect(text).toContain('100.00');
    expect(text).toContain('Couldn’t load your properties');
  });
});
