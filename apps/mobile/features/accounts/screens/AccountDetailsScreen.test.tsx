import {
  AccountTypeDto,
  ApiError,
  type GualletClient,
} from '@guallet/api-client';
import { GualletClientProvider } from '@guallet/api-react';
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import type { ElementType, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  replace: vi.fn(),
  appStateListeners: new Set<(state: string) => void>(),
}));
vi.mock('react-native', () => ({
  ActivityIndicator: 'activity-indicator',
  AppState: {
    addEventListener: (_event: string, listener: (state: string) => void) => {
      mocks.appStateListeners.add(listener);
      return { remove: () => mocks.appStateListeners.delete(listener) };
    },
  },
  Pressable: 'pressable',
  ScrollView: 'scroll-view',
  Text: 'text',
  View: 'view',
  StyleSheet: { create: (styles: unknown) => styles, hairlineWidth: 1 },
}));
vi.mock('expo-router', () => {
  const router = { replace: mocks.replace, back: vi.fn(), push: vi.fn() };
  return {
    useIsFocused: () => true,
    useLocalSearchParams: () => ({ id: 'account' }),
    useRouter: () => router,
  };
});
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useTheme: () => DefaultTheme,
    useAlert: () => mocks.alert,
    Button: 'luna-button',
    Label: 'text',
    Title: 'text',
  };
});
vi.mock('@/components/layout/HeaderBackButton', () => ({
  backHeaderOptions: {},
}));
vi.mock('@/components/layout/AppScreen', () => ({ AppScreen: 'app-screen' }));
vi.mock('@/features/settings/useMobileUserPreferences', () => ({
  useMobileUserPreferences: () => ({ dateFormat: 'dd/MM/yyyy' }),
}));
vi.mock('@/components/avatars', () => ({ AccountImage: 'avatar' }));
vi.mock('../components/AccountTypeIcon', () => ({ AccountTypeIcon: 'icon' }));

import AccountDetailsScreen from './AccountDetailsScreen';

const api = {
  accounts: {
    get: vi.fn(),
    getAccountChartData: vi.fn(),
    getAccountTransactions: vi.fn(),
    delete: vi.fn(),
  },
};
const account = {
  id: 'account',
  name: 'Everyday',
  type: AccountTypeDto.CURRENT_ACCOUNT,
  currency: 'GBP',
  balance: { amount: 100, currency: 'GBP' },
  institutionId: null,
  properties: {
    details: { accountNumber: '12345678', sortCode: '01-02-03' },
    overdraft: null,
  },
};

const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer;
let queryClient: QueryClient;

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
const spoken = () =>
  renderer.root
    .findAllByType(host('view'))
    .map(({ props }) => props.accessibilityLabel)
    .filter(Boolean);
const button = (label: string) =>
  renderer.root
    .findAllByType(host('luna-button'))
    .find(({ props }) => props.children === label)!;
const confirmDelete = async () => {
  act(() => button('Delete account').props.onClick());
  const { actions } = mocks.alert.mock.lastCall?.[0] ?? {};
  await act(async () => actions[1].onPress());
};

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 1, 10) });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mocks.alert.mockReset();
  mocks.replace.mockReset();
  api.accounts.get.mockReset().mockResolvedValue(account);
  api.accounts.delete.mockReset().mockResolvedValue(undefined);
  api.accounts.getAccountTransactions.mockReset().mockResolvedValue([]);
  api.accounts.getAccountChartData.mockReset().mockResolvedValue({
    chart: [{ year: 2027, month: 0, total_in: 50, total_out: -20 }],
    balanceHistory: [{ date: '2027-01-15', balance: 100 }],
  });
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  act(() => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <GualletClientProvider client={api as unknown as GualletClient}>
          <AccountDetailsScreen />
        </GualletClientProvider>
      </QueryClientProvider>,
    );
  });
});
afterEach(() => {
  act(() => renderer.unmount());
  queryClient.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('shows the trends of the last six months and the details', async () => {
  await until(() => expect(text()).toContain('Money in and out'));

  expect(api.accounts.getAccountChartData).toHaveBeenCalledWith(
    'account',
    new Date(Date.UTC(2026, 8, 1)),
    undefined,
  );
  expect(spoken()).toEqual(
    expect.arrayContaining([
      'Feb: £100.00',
      'Jan: £50.00 in, £20.00 out',
      'Feb: £0.00 in, £0.00 out',
      'Sort code: 01-02-03',
    ]),
  );
});

it('moves on to the next month when the app is opened again', async () => {
  await until(() => expect(text()).toContain('Money in and out'));
  vi.setSystemTime(new Date(2027, 2, 2));
  act(() => {
    for (const listener of mocks.appStateListeners) listener('active');
  });

  await until(() => expect(spoken()).toContain('Mar: £0.00 in, £0.00 out'));
  expect(api.accounts.getAccountChartData).toHaveBeenLastCalledWith(
    'account',
    new Date(Date.UTC(2026, 9, 1)),
    undefined,
  );
});

it('offers another try when the history fails', async () => {
  api.accounts.getAccountChartData.mockRejectedValue(new Error('offline'));
  await act(() => queryClient.resetQueries({ queryKey: ['accounts-charts'] }));
  await until(() => expect(text()).toContain('Couldn’t load the history.'));

  api.accounts.getAccountChartData.mockResolvedValue({
    chart: [],
    balanceHistory: [],
  });
  act(() => button('Try again').props.onClick());
  await until(() =>
    expect(text()).toContain('No transactions in the last 6 months.'),
  );
});

it('does not claim an empty history while offline', async () => {
  await until(() => expect(text()).toContain('Money in and out'));
  onlineManager.setOnline(false);
  try {
    act(() => {
      void queryClient.resetQueries({ queryKey: ['accounts-charts'] });
    });
    await until(() => expect(text()).toContain('Couldn’t load the history.'));
  } finally {
    onlineManager.setOnline(true);
  }
});

it('says so when the account does not exist', async () => {
  api.accounts.get.mockRejectedValue(new ApiError('', 404));
  await act(() => queryClient.resetQueries({ queryKey: ['accounts'] }));
  await until(() => expect(text()).toContain('Account not found'));
});

it('deletes the account only after a confirmation', async () => {
  await until(() => expect(button('Delete account')).toBeDefined());
  act(() => button('Delete account').props.onClick());
  expect(api.accounts.delete).not.toHaveBeenCalled();

  await confirmDelete();
  await until(() => expect(mocks.replace).toHaveBeenCalledOnce());
  expect(api.accounts.delete).toHaveBeenCalledWith('account');
});

it('stays on the account when it cannot be deleted', async () => {
  api.accounts.delete.mockRejectedValue(new Error('offline'));
  await until(() => expect(button('Delete account')).toBeDefined());
  await confirmDelete();

  await until(() => expect(mocks.alert).toHaveBeenCalledTimes(2));
  expect(mocks.replace).not.toHaveBeenCalled();
});
