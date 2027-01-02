import { AccountTypeDto, type GualletClient } from '@guallet/api-client';
import { GualletClientProvider } from '@guallet/api-react';
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import type { ElementType, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const preferences = vi.hoisted(() => ({ languageTag: 'en-GB' }));
vi.mock('react-native', () => ({
  Pressable: 'pressable',
  RefreshControl: 'refresh-control',
  Text: 'text',
  View: 'view',
  StyleSheet: { create: (styles: unknown) => styles, hairlineWidth: 1 },
}));
vi.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'view' }));
vi.mock('expo-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useTheme: () => DefaultTheme,
    Button: 'button',
    TextInput: 'text-input',
    KeyboardAwareScrollView: 'scroll-view',
  };
});
vi.mock('@/features/settings/useMobileUserPreferences', () => ({
  useMobileUserPreferences: () => ({ languageTag: preferences.languageTag }),
}));
vi.mock('../components/AccountRow', () => ({ AccountRow: 'account-row' }));
vi.mock('../components/AccountTypeIcon', () => ({
  AccountTypeIcon: 'account-type-icon',
}));

import AccountsScreen from './AccountsScreen';

const api = {
  accounts: { getAll: vi.fn() },
  properties: { getAll: vi.fn() },
};
const gbp = (amount: number) => ({ amount, currency: 'GBP' });
const account = {
  id: 'account',
  name: 'Everyday',
  type: AccountTypeDto.CURRENT_ACCOUNT,
  currency: 'GBP',
  balance: gbp(100),
};
const home = { id: 'home', saleDate: null, currentValue: gbp(200000) };

/** Mocked host components are string tags that React Native types do not list. */
const host = (name: string) => name as unknown as ElementType;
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
    .findAllByType(host('text'))
    .map((node) => [node.props.children as ReactNode].flat(2).join(''))
    .join('\n');
const refreshControl = () =>
  renderer.root.findByType(host('scroll-view')).props.refreshControl.props;
const pending = () => {
  let answer = (_data: unknown) => {};
  const promise = new Promise((resolve) => (answer = resolve));
  return { promise, answer: (data: unknown) => answer(data) };
};

function render() {
  act(() => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <GualletClientProvider client={api as unknown as GualletClient}>
          <AccountsScreen />
        </GualletClientProvider>
      </QueryClientProvider>,
    );
  });
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  api.accounts.getAll.mockReset().mockResolvedValue([account]);
  api.properties.getAll.mockReset().mockResolvedValue([home]);
});
afterEach(() => {
  act(() => renderer.unmount());
  queryClient.clear();
  preferences.languageTag = 'en-GB';
  onlineManager.setOnline(true);
});

describe('AccountsScreen', () => {
  it('keeps refreshing until the properties answer too', async () => {
    render();
    await until(() => expect(text()).toContain('200,100.00'));
    const properties = pending();
    api.properties.getAll.mockReturnValue(properties.promise);

    act(() => refreshControl().onRefresh());
    await until(() => {
      const { status, fetchStatus, dataUpdateCount } =
        queryClient.getQueryState(['accounts']) ?? {};
      expect([status, fetchStatus, dataUpdateCount]).toEqual([
        'success',
        'idle',
        2,
      ]);
    });
    expect(refreshControl().refreshing).toBe(true);

    properties.answer([home]);
    await until(() => expect(refreshControl().refreshing).toBe(false));
  });

  it('formats the totals for the locale of the user', async () => {
    preferences.languageTag = 'es-ES';
    render();
    await until(() => expect(text()).toContain('200.100,00'));
    expect(text()).not.toContain('200,100.00');
  });

  it('retries both when both failed', async () => {
    api.accounts.getAll.mockRejectedValueOnce(new Error('offline'));
    api.properties.getAll.mockRejectedValueOnce(new Error('offline'));
    render();
    await until(() => expect(text()).toContain('Couldn’t load accounts'));

    const retry = renderer.root
      .findAllByType(host('button'))
      .find((button) => button.props.children === 'Try again');
    act(() => retry?.props.onClick());
    await until(() => expect(text()).toContain('200,100.00'));
    expect(text()).not.toContain('Couldn’t load');
  });

  it('shows the accounts while the properties load', async () => {
    api.properties.getAll.mockReturnValue(new Promise(() => {}));
    render();
    await until(() =>
      expect(renderer.root.findAllByType(host('account-row'))).toHaveLength(1),
    );
    // Without the properties the total would be wrong.
    expect(text()).not.toContain('NET WORTH');
  });

  it('shows the net worth of a property without any account', async () => {
    api.accounts.getAll.mockResolvedValue([]);
    render();
    await until(() => expect(text()).toContain('200,000.00'));
    expect(text()).toContain('No accounts yet');
  });

  it('says so when the properties fail, even without accounts', async () => {
    api.accounts.getAll.mockResolvedValue([]);
    api.properties.getAll.mockRejectedValue(new Error('offline'));
    render();
    await until(() =>
      expect(text()).toContain('Couldn’t load your properties'),
    );
  });

  it('shows no net worth when the accounts were never requested', async () => {
    await queryClient.prefetchQuery({
      queryKey: ['properties'],
      queryFn: () => [home],
      staleTime: Infinity,
    });
    onlineManager.setOnline(false);
    render();
    await until(() => expect(text()).toContain('Couldn’t load accounts'));
    expect(text()).not.toContain('200,000.00');
    expect(text()).not.toContain('No accounts yet');
  });
});
