import {
  AccountTypeDto,
  RecurrenceCadence,
  RecurringPaymentType,
  type GualletClient,
} from '@guallet/api-client';
import { GualletClientProvider, onlineManager } from '@guallet/api-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ElementType } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { router, focus } = vi.hoisted(() => ({
  focus: { effect: () => {} },
  router: { push: vi.fn(), navigate: vi.fn() },
}));
vi.mock('expo-router', async () => {
  const { useEffect } = await import('react');
  return {
    Stack: { Screen: () => null },
    useFocusEffect: (effect: () => void) => {
      focus.effect = effect;
      useEffect(effect, [effect]);
    },
    useIsFocused: () => true,
    useRouter: () => router,
  };
});
vi.mock('react-native', () => ({
  AppState: { addEventListener: () => ({ remove: vi.fn() }) },
  Pressable: 'pressable',
  ScrollView: 'scroll-view',
  StyleSheet: { create: (styles: unknown) => styles },
  Text: 'text',
  View: 'view',
}));
vi.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'view' }));
vi.mock('react-native-svg', () => ({ default: 'svg', Path: 'path' }));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return { useTheme: () => DefaultTheme };
});
vi.mock('@guallet/luna-mobile/icons', () => ({ ChevronDownIcon: 'icon' }));
vi.mock('@/components/ui/SelectionSheet', () => ({
  SelectionSheet: 'selection-sheet',
}));
vi.mock('@/features/notifications/components/DashboardNotifications', () => ({
  DashboardNotifications: 'notifications',
  NotificationBell: 'notification-bell',
}));
vi.mock('@/features/settings/useMobileUserPreferences', () => ({
  useMobileUserPreferences: () => ({
    dateFormat: 'DD/MM/YYYY',
    defaultCurrency: 'GBP',
    languageTag: 'en-GB',
  }),
}));

import DashboardScreen from '@/app/(protected)/(tabs)/index';

const host = (name: string) => name as unknown as ElementType;
const today = new Date();
const transaction = (id: string, amount: number, extra: object = {}) => ({
  id,
  amount,
  categoryId: null,
  currency: 'GBP',
  date: today.toISOString(),
  description: id,
  ...extra,
});
const transactions = [
  transaction('Salary', 1000),
  transaction('Food', -200, { categoryId: 'food' }),
  transaction('Trip', -50, { categoryId: 'fun', currency: 'EUR' }),
];

const loadTransactions = vi.fn();
const getBudgets = vi.fn();
const getInbox = vi.fn();
const getSubscriptions = vi.fn();
const getAccounts = vi.fn();
const getGoals = vi.fn();
const api = {
  accounts: { getAll: getAccounts },
  budgets: { getAll: getBudgets },
  categories: {
    getAll: vi.fn(async () => [
      { id: 'food', name: 'Groceries', colour: '#fff' },
      { id: 'fun', name: 'Holidays' },
    ]),
  },
  properties: { getAll: vi.fn(async () => []) },
  savingGoals: { getAll: getGoals },
  subscriptions: { getAll: getSubscriptions },
  transactions: { getInbox, loadTransactions },
  users: { getUserDetails: vi.fn(async () => ({ name: 'Ana Ruiz' })) },
} as unknown as GualletClient;

let renderer: ReactTestRenderer;
let queryClient: QueryClient;

const until = (assertion: () => void) =>
  vi.waitFor(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve));
    });
    assertion();
  });
const text = () => JSON.stringify(renderer.toJSON());
const labels = () =>
  renderer.root
    .findAll(
      ({ type, props }) =>
        typeof type === 'string' && Boolean(props.accessibilityLabel),
    )
    .map(({ props }) => props.accessibilityLabel as string);
const press = (label: string) =>
  act(() =>
    renderer.root
      .findAllByType(host('pressable'))
      .find(({ props }) => props.accessibilityLabel === label)!
      .props.onPress(),
  );
const sheet = (title: string) =>
  renderer.root
    .findAllByType(host('selection-sheet'))
    .find(({ props }) => props.title === title)!;
function render() {
  act(() => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <GualletClientProvider client={api}>
          <DashboardScreen />
        </GualletClientProvider>
      </QueryClientProvider>,
    );
  });
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  router.push.mockReset();
  router.navigate.mockReset();
  loadTransactions.mockReset().mockImplementation(async (args: object) => {
    if ('includeTotals' in args) {
      const totals = [
        { currency: 'EUR', income: 0, spending: 50 },
        { currency: 'GBP', income: 1000, spending: 200 },
      ];
      return { meta: { total: 3, totals }, transactions: [] };
    }
    return { meta: { total: 3, hasMore: false }, transactions };
  });
  getBudgets.mockReset().mockResolvedValue([
    { id: 'low', name: 'Low', amount: 100, spent: 10, currency: 'GBP' },
    { id: 'high', name: 'High', amount: 100, spent: 95, currency: 'GBP' },
  ]);
  getInbox.mockReset().mockResolvedValue({
    meta: { total: 9 },
    transactions: [transaction('Unknown shop', -3)],
  });
  getSubscriptions.mockReset().mockResolvedValue([
    {
      id: 'tv',
      name: 'TV',
      amount: 120,
      currency: 'GBP',
      cadence: RecurrenceCadence.YEARLY,
      type: RecurringPaymentType.SUBSCRIPTION,
    },
    {
      id: 'pay',
      name: 'Pay',
      amount: 5000,
      currency: 'GBP',
      cadence: RecurrenceCadence.MONTHLY,
      type: RecurringPaymentType.REGULAR_INCOME,
    },
  ]);
  getAccounts.mockReset().mockResolvedValue([
    {
      id: 'main',
      name: 'Main',
      type: AccountTypeDto.CURRENT_ACCOUNT,
      currency: 'GBP',
      balance: { amount: 10, currency: 'GBP' },
    },
    {
      id: 'house',
      name: 'House',
      type: AccountTypeDto.MORTGAGE,
      currency: 'GBP',
      balance: { amount: -10, currency: 'GBP' },
    },
  ]);
  getGoals.mockReset().mockResolvedValue([
    {
      id: 'car',
      name: 'Car',
      currency: 'GBP',
      accounts: [],
      currentAmount: 1,
      targetAmount: 2,
      progressPercentage: 50,
    },
  ]);
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
});
afterEach(() => {
  act(() => renderer.unmount());
  queryClient.clear();
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

it('shows every widget', async () => {
  render();
  await until(() => expect(text()).not.toContain('Loading '));
  const all = labels();
  expect(all).toContain('Income, +£1,000.00');
  expect(all).toContain('Spending, −£200.00');
  expect(all.join('\n')).toContain('Your balance changed by +£800.00');
  expect(all.join('\n')).toContain('+£1,000.00 in, −£200.00 out');
  expect(all).toContain('Groceries, 100%, £200.00');
  // The budget closest to its limit goes first.
  expect(all.indexOf('High, 95% used this month, £95.00 of £100.00')).toBe(
    all.indexOf('Low, 10% used this month, £10.00 of £100.00') - 1,
  );
  expect(all).toContain('TV, Yearly, £120.00');
  expect(all.join('\n')).not.toContain('Pay,');
  expect(text()).toContain('£10.00');
  expect(all).toContain('Main, Current account, £10.00');
  expect(all.join('\n')).not.toContain('House');
  expect(text()).toContain('9 transactions to categorise');
  expect(all).toContain('View Car goal');
  expect(renderer.root.findAllByType(host('notifications'))).toHaveLength(1);
});

it('opens the screen of each widget', async () => {
  render();
  await until(() => expect(text()).not.toContain('Loading '));
  for (const [label, method, route] of [
    ['See all: Budgets', 'navigate', '/(protected)/(tabs)/budgets'],
    ['See all: Current accounts', 'navigate', '/(protected)/(tabs)/accounts'],
    ['See all: Recurring payments', 'push', '/recurring'],
    ['See all: Saving goals', 'push', '/saving-goals'],
    ['High, 95% used this month, £95.00 of £100.00', 'push', '/budgets/high'],
    ['Main, Current account, £10.00', 'push', '/accounts/main'],
    ['TV, Yearly, £120.00', 'push', '/recurring/tv'],
    ['Unknown shop, -£3.00', 'push', '/transactions/Unknown shop'],
  ] as const) {
    press(label);
    expect(router[method]).toHaveBeenLastCalledWith(route);
  }
  for (const title of [
    'Income and spending',
    'Balance trend',
    'Monthly in and out',
    'Spending by category',
    'Recent transactions',
  ]) {
    router.navigate.mockReset();
    press(`See all: ${title}`);
    expect(router.navigate).toHaveBeenCalledWith(
      '/(protected)/(tabs)/transactions',
    );
  }
  press('See all: Needs a category');
  expect(router.push).toHaveBeenLastCalledWith('/transactions/inbox');
});

it('loads the chosen period, with one request for the charts', async () => {
  render();
  await until(() => expect(text()).not.toContain('Loading '));
  loadTransactions.mockClear();
  act(() => sheet('Period').props.onSelect('lastYear'));
  await until(() => expect(text()).not.toContain('Loading '));

  expect(labels()).toContain('Period: Last year');
  expect(loadTransactions).toHaveBeenCalledTimes(2);
  const year = today.getFullYear() - 1;
  for (const [args] of loadTransactions.mock.calls) {
    expect(args).toMatchObject({
      startDate: new Date(year, 0, 1),
      endDate: new Date(year, 11, 31),
    });
  }
});

it('shows one currency at a time', async () => {
  render();
  await until(() => expect(text()).not.toContain('Loading '));
  expect(labels()).toContain('Currency of spending by category: GBP');
  act(() => {
    renderer.root
      .findAllByType(host('selection-sheet'))
      .filter(({ props }) => props.title === 'Currency')
      .at(-1)!
      .props.onSelect('EUR');
  });
  expect(labels()).toContain('Holidays, 100%, €50.00');
});

it('says when the charts leave transactions out', async () => {
  loadTransactions.mockImplementation(async () => ({
    meta: { total: 1200, hasMore: true, totals: [] },
    transactions,
  }));
  render();
  await until(() => expect(text()).toContain('latest 3 of 1200 transactions'));
});

it('keeps the other widgets when one fails, and retries it', async () => {
  getBudgets.mockRejectedValue(new Error('500'));
  render();
  await until(() => expect(text()).toContain('This couldn’t be loaded.'));
  expect(labels()).toContain('Main, Current account, £10.00');

  getBudgets.mockResolvedValue([]);
  press('Try again');
  await until(() => expect(text()).toContain('No budgets yet.'));
  expect(text()).not.toContain('This couldn’t be loaded.');
});

it('keeps cached data visible while an offline refresh is paused', async () => {
  render();
  await until(() =>
    expect(labels()).toContain('Main, Current account, £10.00'),
  );
  onlineManager.setOnline(false);
  await queryClient.refetchQueries();
  await until(() =>
    expect(text()).toContain('You’re offline. Showing saved data.'),
  );
  expect(labels()).toContain('Main, Current account, £10.00');
  onlineManager.setOnline(true);
  await until(() => expect(text()).not.toContain('You’re offline.'));
});

it('loads new data when the user comes back to the tab', async () => {
  render();
  await until(() => expect(text()).not.toContain('Loading '));
  getAccounts.mockClear();
  getAccounts.mockResolvedValue([]);
  await act(async () => focus.effect());
  await until(() => expect(text()).toContain('No current accounts'));
  expect(getAccounts).toHaveBeenCalledOnce();
});

it('does not take offline for empty', async () => {
  onlineManager.setOnline(false);
  render();
  await until(() => expect(text()).toContain('You’re offline.'));
  expect(text()).not.toContain('No budgets yet.');
  expect(text()).not.toContain('Loading ');
});

it('tells when there is nothing yet', async () => {
  loadTransactions.mockResolvedValue({
    meta: { total: 0, totals: [], hasMore: false },
    transactions: [],
  });
  for (const list of [getBudgets, getSubscriptions, getAccounts, getGoals]) {
    list.mockResolvedValue([]);
  }
  getInbox.mockResolvedValue({ meta: { total: 0 }, transactions: [] });
  render();
  await until(() => expect(text()).not.toContain('Loading '));
  for (const message of [
    'No transactions in this period.',
    'No categorised spending in this period.',
    'No transactions yet.',
    'No budgets yet.',
    'No recurring payments yet.',
    'No current accounts or credit cards yet.',
    'Everything is categorised.',
    'No saving goals yet.',
  ]) {
    expect(text()).toContain(message);
  }
});
