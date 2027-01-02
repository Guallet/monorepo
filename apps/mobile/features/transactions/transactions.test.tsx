import type { GualletClient } from '@guallet/api-client';
import { GualletClientProvider, onlineManager } from '@guallet/api-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ElementType, ReactElement, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type Action = { text: string; onPress?: () => void };
type ListProps = {
  data?: { id: string }[];
  sections?: { data: { id: string }[] }[];
  renderItem: (row: { item: { id: string } }) => ReactNode;
  ListEmptyComponent: ReactNode;
  ListFooterComponent?: ReactNode;
};

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  back: vi.fn(),
  push: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('react-native', async () => {
  const { Fragment, createElement } = await import('react');
  /** Renders every row, as the native lists do for the visible ones. */
  const List = ({ data, sections, renderItem, ...props }: ListProps) => {
    const items = data ?? sections!.flatMap((section) => section.data);
    return createElement('list', props as object, [
      createElement(Fragment, { key: 'footer' }, props.ListFooterComponent),
      ...items.map((item) =>
        createElement(Fragment, { key: item.id }, renderItem({ item })),
      ),
      items.length === 0 &&
        createElement(Fragment, { key: 'empty' }, props.ListEmptyComponent),
    ]);
  };
  return {
    ActivityIndicator: 'activity-indicator',
    FlatList: List,
    Keyboard: { dismiss: vi.fn() },
    Pressable: 'pressable',
    RefreshControl: 'refresh-control',
    SectionList: List,
    StyleSheet: { create: (styles: unknown) => styles, hairlineWidth: 1 },
    Text: 'text',
    View: 'view',
  };
});
vi.mock('@expo/vector-icons', () => ({ Ionicons: 'icon' }));
vi.mock('expo-router', () => {
  const router = { back: mocks.back, push: mocks.push };
  return { useRouter: () => router };
});
vi.mock('expo-router/react-navigation', () => ({
  usePreventRemove: vi.fn(),
}));
vi.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'view' }));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useAlert: () => mocks.alert,
    useTheme: () => DefaultTheme,
    useToast: () => mocks.toast,
    BottomSheet: 'bottom-sheet',
    Button: 'luna-button',
    DateInput: 'date-input',
    KeyboardAwareScrollView: 'scroll-view',
    Stack: 'stack',
    TextInput: 'text-input',
  };
});
vi.mock('@guallet/luna-mobile/icons', () => ({
  ChevronRightIcon: 'icon',
  MoreIcon: 'icon',
}));
vi.mock('@/components/layout/AppScreen', () => ({ AppScreen: 'app-screen' }));
vi.mock('@/components/layout/HeaderBackButton', () => ({
  backHeaderOptions: 'back-header',
}));
vi.mock('@/components/category-picker/CategoryPicker', () => ({
  CategoryPicker: 'category-picker',
  CategoryPickerContent: 'category-content',
  CategoryPickerSheet: 'category-sheet',
}));
vi.mock('@/components/CurrencyInput', () => ({
  CurrencyInput: 'currency-input',
}));
vi.mock('@/components/ui/SelectionSheet', () => ({
  SelectionSheet: 'selection-sheet',
}));
vi.mock('@/features/settings/useMobileUserPreferences', () => ({
  useMobileUserPreferences: () => ({
    dateFormat: 'DD/MM/YYYY',
    defaultCurrency: 'EUR',
  }),
}));
vi.mock('./components/TransactionFiltersSheet', () => ({
  TransactionFiltersSheet: 'filters-sheet',
}));

import { NewTransactionScreen } from './screens/NewTransactionScreen';
import { TransactionDetailsScreen } from './screens/TransactionDetailsScreen';
import { TransactionInboxScreen } from './screens/TransactionInboxScreen';
import { TransactionsListScreen } from './screens/TransactionsListScreen';

const coffee = {
  id: 'coffee',
  accountId: 'bank',
  amount: -3.5,
  currency: 'GBP',
  date: '2026-12-30T09:15:00.000Z',
  description: 'Coffee',
  notes: null,
  categoryId: 'food',
};
const page = (transactions: object[]) => ({
  meta: { total: transactions.length, page: 1, pageSize: 50, hasMore: false },
  transactions,
});

const api = {
  accounts: { getAll: vi.fn() },
  categories: { getAll: vi.fn() },
  classification: { dismiss: vi.fn() },
  transactions: {
    create: vi.fn(),
    delete: vi.fn(),
    get: vi.fn(),
    getInbox: vi.fn(),
    loadTransactions: vi.fn(),
    update: vi.fn(),
  },
};

const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer;
let queryClient: QueryClient;

const show = (screen: ReactElement) =>
  act(() => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <GualletClientProvider client={api as unknown as GualletClient}>
          {screen}
        </GualletClientProvider>
      </QueryClientProvider>,
    );
  });
const until = (assertion: () => void) =>
  vi.waitFor(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve));
    });
    assertion();
  });
const byType = (type: string) => renderer.root.findByType(host(type));
const text = () =>
  renderer.root
    .findAllByType(host('text'))
    .map(({ props }) => [props.children].flat().join(''))
    .join('\n');
const button = (label: string) =>
  renderer.root
    .findAllByType(host('luna-button'))
    .find(
      ({ props }) =>
        props.children === label ||
        props.accessibilityLabel === label ||
        props.children?.props?.children === label,
    );
const press = (label: string) =>
  act(async () => button(label)!.props.onClick());
const pressRow = (label: string) =>
  act(async () =>
    renderer.root
      .findAllByType(host('pressable'))
      .find(({ props }) => props.accessibilityLabel === label)!
      .props.onPress(),
  );
const input = (label: string) =>
  renderer.root
    .findAllByType(host('text-input'))
    .find(
      ({ props }) =>
        props.label === label || props.accessibilityLabel === label,
    )!;
const type = (label: string, value: string) =>
  act(async () => input(label).props.onChangeText(value));
/** Chooses an action of the last alert. */
const chooseAction = (label: string) =>
  act(async () => {
    const [{ actions }] = mocks.alert.mock.lastCall as [{ actions: Action[] }];
    actions.find((action) => action.text === label)!.onPress!();
  });

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  onlineManager.setOnline(true);
  for (const mock of Object.values(api).flatMap((group) =>
    Object.values(group),
  )) {
    mock.mockReset().mockResolvedValue(undefined);
  }
  api.accounts.getAll.mockResolvedValue([
    { id: 'bank', name: 'Bank', currency: 'GBP' },
  ]);
  api.categories.getAll.mockResolvedValue([
    { id: 'food', name: 'Food', parentId: null },
    { id: 'fun', name: 'Fun', parentId: null },
  ]);
  api.transactions.get.mockResolvedValue(coffee);
  api.transactions.getInbox.mockResolvedValue(page([]));
  api.transactions.loadTransactions.mockResolvedValue(page([coffee]));
  api.transactions.update.mockResolvedValue(coffee);
  api.transactions.create.mockResolvedValue(coffee);
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
});
afterEach(() => {
  act(() => renderer.unmount());
  queryClient.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

it('adds a transaction in the currency of its account', async () => {
  show(<NewTransactionScreen />);
  await until(() =>
    expect(byType('selection-sheet').props.options).toHaveLength(1),
  );
  await press('Add transaction');
  expect(input('Amount').props.error).toBe('Enter an amount, such as 12.50.');
  expect(api.transactions.create).not.toHaveBeenCalled();

  await act(async () => byType('selection-sheet').props.onSelect('bank'));
  await type('Description', ' Lunch ');
  await type('Amount', '12,50');
  await act(async () => byType('category-picker').props.onChange('food'));
  await act(async () =>
    byType('date-input').props.onChange(new Date(2026, 11, 24)),
  );
  await press('Add transaction');
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
  expect(api.transactions.create).toHaveBeenCalledWith({
    request: {
      accountId: 'bank',
      description: 'Lunch',
      notes: null,
      amount: -12.5,
      currency: 'GBP',
      date: new Date('2026-12-24T00:00:00.000Z'),
      categoryId: 'food',
    },
  });
});

it('edits a transaction and leaves its time alone', async () => {
  show(<TransactionDetailsScreen transactionId="coffee" />);
  await until(() => expect(input('Description')).toBeDefined());
  expect(input('Description').props.value).toBe('Coffee');
  expect(input('Amount').props.value).toBe('3.5');
  expect(button('Save changes')!.props.disabled).toBe(true);

  await type('Description', 'Tea');
  // The picker gives a new object for the same day.
  await act(async () =>
    byType('date-input').props.onChange(new Date(2026, 11, 30)),
  );
  api.transactions.update.mockRejectedValueOnce(new Error('down'));
  await press('Save changes');
  await until(() =>
    expect(text()).toContain('We couldn’t save this transaction.'),
  );
  expect(mocks.back).not.toHaveBeenCalled();
  expect(input('Description').props.value).toBe('Tea');

  await press('Save changes');
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
  expect(api.transactions.update).toHaveBeenLastCalledWith({
    transactionId: 'coffee',
    request: {
      accountId: 'bank',
      description: 'Tea',
      notes: null,
      amount: -3.5,
      currency: 'GBP',
      categoryId: 'food',
    },
  });
});

it('deletes a transaction only after a confirmation', async () => {
  show(<TransactionDetailsScreen transactionId="coffee" />);
  await until(() => expect(button('Delete transaction')).toBeDefined());
  await press('Delete transaction');
  expect(api.transactions.delete).not.toHaveBeenCalled();

  await chooseAction('Delete');
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
  expect(api.transactions.delete).toHaveBeenCalledWith('coffee');
});

it('does not wait for a connection to save', async () => {
  show(<TransactionDetailsScreen transactionId="coffee" />);
  await until(() => expect(input('Description')).toBeDefined());
  onlineManager.setOnline(false);
  await type('Description', 'Tea');
  await press('Save changes');
  await until(() => expect(text()).toContain('You’re offline.'));
  expect(api.transactions.update).not.toHaveBeenCalled();
});

it('keeps the currency of a payment abroad', async () => {
  api.accounts.getAll.mockResolvedValue([
    { id: 'bank', name: 'Bank', currency: 'GBP' },
    { id: 'savings', name: 'Savings', currency: 'GBP' },
    { id: 'french', name: 'French', currency: 'EUR' },
  ]);
  api.transactions.get.mockResolvedValue({ ...coffee, currency: 'USD' });
  show(<TransactionDetailsScreen transactionId="coffee" />);
  await until(() =>
    expect(byType('selection-sheet').props.options).toHaveLength(3),
  );
  const choose = (id: string) =>
    act(async () => byType('selection-sheet').props.onSelect(id));
  await choose('savings');
  expect(byType('currency-input').props.value).toBe('USD');
  await choose('french');
  expect(byType('currency-input').props.value).toBe('EUR');
});

it('does not say that there are no accounts when they fail to load', async () => {
  api.accounts.getAll.mockRejectedValueOnce(new Error('down'));
  show(<NewTransactionScreen />);
  await until(() =>
    expect(text()).toContain('We couldn’t load your accounts.'),
  );
  expect(text()).not.toContain('A transaction needs an account.');
  await press('Load accounts again');
  await until(() =>
    expect(byType('selection-sheet').props.options).toHaveLength(1),
  );
});

it('closes only the notes that were saved', async () => {
  let finish!: (value: object) => void;
  api.transactions.loadTransactions.mockResolvedValue(
    page([coffee, { ...coffee, id: 'lunch', description: 'Lunch' }]),
  );
  api.transactions.update.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  show(<TransactionsListScreen />);
  await until(() => expect(text()).toContain('Lunch'));
  await pressRow('Quick edit Coffee');
  await press('Notes');
  await press('Save notes');
  expect(input('Notes').props.disabled).toBe(true);
  // Choosing one closes the sheet, which would lose notes that fail to save.
  expect(button('Category')!.props.disabled).toBe(true);
  await act(async () => byType('bottom-sheet').props.onClose());

  await pressRow('Quick edit Lunch');
  await press('Notes');
  await type('Notes', 'With Ana');
  finish(coffee);
  await until(() => expect(mocks.toast.success).toHaveBeenCalledOnce());
  expect(byType('bottom-sheet').props.isOpen).toBe(true);
  expect(input('Notes').props.value).toBe('With Ana');
});

it('retries a failed inbox page without losing the first page', async () => {
  api.transactions.getInbox
    .mockResolvedValueOnce({
      meta: { total: 2, page: 1, pageSize: 1, hasMore: true },
      transactions: [coffee],
    })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(
      page([{ ...coffee, id: 'lunch', description: 'Lunch' }]),
    );
  show(<TransactionInboxScreen />);
  await until(() => expect(text()).toContain('Coffee'));
  await act(async () => byType('list').props.onEndReached());
  await until(() =>
    expect(text()).toContain('Couldn’t load more transactions'),
  );
  expect(text()).toContain('Coffee');
  // The footer makes the list longer, and the list says again it is at the end.
  await act(async () => byType('list').props.onEndReached());
  await until(() => expect(button('Try again')).toBeDefined());
  expect(api.transactions.getInbox).toHaveBeenCalledTimes(2);
  await press('Try again');
  await until(() => expect(text()).toContain('Lunch'));
  expect(api.transactions.getInbox).toHaveBeenCalledTimes(3);
});

it('retries a failed page of the list only from the button', async () => {
  api.transactions.loadTransactions
    .mockResolvedValueOnce({
      meta: { total: 2, page: 1, pageSize: 1, hasMore: true },
      transactions: [coffee],
    })
    .mockRejectedValueOnce(new Error('down'))
    .mockResolvedValueOnce(
      page([{ ...coffee, id: 'lunch', description: 'Lunch' }]),
    );
  show(<TransactionsListScreen />);
  await until(() => expect(text()).toContain('Coffee'));
  await act(async () => byType('list').props.onEndReached());
  await until(() =>
    expect(text()).toContain('Couldn’t load more transactions'),
  );
  await act(async () => byType('list').props.onEndReached());
  expect(api.transactions.loadTransactions).toHaveBeenCalledTimes(2);
  await press('Try again');
  await until(() => expect(text()).toContain('Lunch'));
});

it('leaves the form when the connection is lost after saving', async () => {
  show(<TransactionDetailsScreen transactionId="coffee" />);
  await until(() => expect(input('Description')).toBeDefined());
  await type('Description', 'Tea');
  api.transactions.get.mockReturnValue(new Promise(() => {}));
  api.accounts.getAll.mockReturnValue(new Promise(() => {}));
  await press('Save changes');
  await until(() => expect(api.transactions.get).toHaveBeenCalledTimes(2));
  expect(mocks.back).not.toHaveBeenCalled();
  act(() => onlineManager.setOnline(false));
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
});

it('shows a way back on every screen of its stack', async () => {
  for (const screen of [
    <NewTransactionScreen key="new" />,
    <TransactionInboxScreen key="inbox" />,
    <TransactionDetailsScreen key="details" transactionId="coffee" />,
  ]) {
    show(screen);
    const hasBack = () =>
      expect(byType('app-screen').props.headerOptions).toBe('back-header');
    hasBack();
    await until(() => expect(queryClient.isFetching()).toBe(0));
    hasBack();
    if (screen.key !== 'details') act(() => renderer.unmount());
  }
});

it('saves the notes together with a category', async () => {
  show(<TransactionsListScreen />);
  await until(() => expect(text()).toContain('Coffee'));
  await pressRow('Quick edit Coffee');
  await press('Notes');
  await type('Notes', 'With Ana');
  await press('Category');
  const choose = (id: string) =>
    act(async () => {
      byType('category-content').props.onChange(id);
      byType('category-content').props.onClose();
    });

  api.transactions.update.mockRejectedValueOnce(new Error('down'));
  await choose('fun');
  // A toast would wait until the sheet closes.
  await until(() => expect(text()).toContain('Couldn’t save the transaction.'));
  expect(mocks.toast.error).not.toHaveBeenCalled();
  expect(input('Notes').props.value).toBe('With Ana');
  await press('Category');
  expect(byType('category-content').props.value).toBe('fun');

  await choose('food');
  await until(() => expect(byType('bottom-sheet').props.isOpen).toBe(false));
  expect(api.transactions.update).toHaveBeenLastCalledWith({
    transactionId: 'coffee',
    request: { categoryId: 'food', notes: 'With Ana' },
  });
  expect(mocks.toast.success).toHaveBeenCalledWith('Category and notes saved');
});

it('loads the next page of the inbox after a reload', async () => {
  const first = {
    meta: { total: 2, page: 1, pageSize: 1, hasMore: true },
    transactions: [coffee],
  };
  api.transactions.getInbox.mockResolvedValue(first);
  show(<TransactionInboxScreen />);
  await until(() => expect(text()).toContain('Coffee'));

  let finish!: (value: object) => void;
  api.transactions.getInbox.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  act(() => void queryClient.invalidateQueries());
  await act(async () => byType('list').props.onEndReached());
  api.transactions.getInbox.mockResolvedValue(
    page([{ ...coffee, id: 'lunch', description: 'Lunch' }]),
  );
  finish(first);
  await until(() => expect(text()).toContain('Lunch'));
});

it('filters the list, and clears filters that match nothing', async () => {
  show(<TransactionsListScreen />);
  await until(() => expect(text()).toContain('Coffee'));

  api.transactions.loadTransactions.mockResolvedValueOnce(page([]));
  const filters = {
    accounts: ['bank'],
    categories: ['fun'],
    startDate: new Date(2026, 11, 1),
    endDate: new Date(2026, 11, 31),
  };
  await act(async () => byType('filters-sheet').props.onApply(filters));
  await until(() => expect(text()).toContain('No transactions found'));
  expect(api.transactions.loadTransactions).toHaveBeenLastCalledWith(
    expect.objectContaining(filters),
  );

  await press('Clear filters');
  await until(() => expect(text()).toContain('Coffee'));
});

it('does not call the list empty when it cannot be loaded', async () => {
  onlineManager.setOnline(false);
  show(<TransactionsListScreen />);
  await until(() =>
    expect(text()).toContain('We couldn’t load your transactions'),
  );
  expect(text()).not.toContain('No transactions yet');
});

it('changes the category and the notes from the list', async () => {
  show(<TransactionsListScreen />);
  await until(() => expect(text()).toContain('Coffee'));

  await pressRow('Quick edit Coffee');
  expect(byType('category-content').props.value).toBe('food');
  await act(async () => {
    byType('category-content').props.onChange(null);
    byType('category-content').props.onClose();
  });
  expect(byType('bottom-sheet').props.isOpen).toBe(false);
  await until(() =>
    expect(mocks.toast.success).toHaveBeenCalledWith('Category saved'),
  );
  expect(api.transactions.update).toHaveBeenLastCalledWith({
    transactionId: 'coffee',
    request: { categoryId: null },
  });

  await pressRow('Quick edit Coffee');
  await press('Notes');
  await type('Notes', ' With Ana ');
  api.transactions.update.mockRejectedValueOnce(new Error('down'));
  await press('Save notes');
  await until(() => expect(text()).toContain('Couldn’t save the transaction.'));
  expect(mocks.toast.error).not.toHaveBeenCalled();
  await press('Category');
  await press('Notes');
  expect(input('Notes').props.value).toBe(' With Ana ');

  await press('Save notes');
  await until(() => expect(byType('bottom-sheet').props.isOpen).toBe(false));
  expect(api.transactions.update).toHaveBeenLastCalledWith({
    transactionId: 'coffee',
    request: { notes: 'With Ana' },
  });
});

it('reviews the inbox', async () => {
  const uncategorised = { ...coffee, categoryId: undefined };
  const byRule = { ...uncategorised, processedCategoryId: 'food' };
  const byService = {
    ...uncategorised,
    id: 'cinema',
    description: 'Cinema',
    suggestion: {
      id: 'suggestion',
      source: 'decision_api',
      categoryId: 'fun',
      confidence: 0.914,
      ruleId: null,
    },
  };
  const unknown = { ...uncategorised, id: 'shop', description: 'Shop' };
  api.transactions.getInbox.mockResolvedValue(
    page([byRule, byService, unknown]),
  );
  show(<TransactionInboxScreen />);
  await until(() => expect(button('Confirm Food for Coffee')).toBeDefined());
  expect(text()).toContain('Suggested by your rules');
  expect(text()).toContain('Suggested by your service · 91%');
  expect(button('Dismiss the suggestion for Coffee')).toBeUndefined();

  await press('Dismiss the suggestion for Cinema');
  await until(() =>
    expect(api.classification.dismiss).toHaveBeenCalledWith('suggestion'),
  );

  // A second press before the first one ends changes nothing.
  const confirm = button('Confirm Food for Coffee')!.props.onClick;
  api.transactions.getInbox.mockResolvedValue(page([unknown]));
  await act(async () => {
    confirm();
    confirm();
  });
  await until(() => expect(text()).not.toContain('Coffee'));
  expect(api.transactions.update).toHaveBeenCalledOnce();
  expect(api.transactions.update).toHaveBeenCalledWith({
    transactionId: 'coffee',
    request: { categoryId: 'food' },
  });

  await press('Choose a category for Shop');
  api.transactions.getInbox.mockResolvedValue(page([]));
  await act(async () => byType('category-sheet').props.onChange('fun'));
  await until(() => expect(text()).toContain('You’re all caught up'));
  expect(api.transactions.update).toHaveBeenLastCalledWith({
    transactionId: 'shop',
    request: { categoryId: 'fun' },
  });
});
