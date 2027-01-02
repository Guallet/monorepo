import type { BudgetDto } from '@guallet/api-client';
import type { ElementType } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('react-native', () => ({
  KeyboardAvoidingView: 'view',
  Platform: { OS: 'ios' },
  Pressable: 'pressable',
  ScrollView: 'scroll-view',
  Text: 'text',
  View: 'view',
  StyleSheet: { create: (styles: unknown) => styles, hairlineWidth: 1 },
}));
vi.mock('expo-router', () => {
  const router = { back: vi.fn(), canGoBack: () => true, replace: vi.fn() };
  return { useRouter: () => router };
});
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useTheme: () => DefaultTheme,
    Button: 'luna-button',
    ColorPicker: 'color-picker',
    IconPicker: 'icon-picker',
    TextInput: 'text-input',
  };
});
vi.mock('@guallet/luna-mobile/icons', () => ({
  CategoryIcon: 'icon',
  ChevronRightIcon: 'icon',
}));
vi.mock('@guallet/api-react', () => {
  const accounts = [{ id: 'account', currency: 'GBP' }];
  const categories = [{ id: 'food', name: 'Food', parentId: null }];
  const onlineManager = { isOnline: () => true };
  const query = { isError: false, isLoading: false, refetch: vi.fn() };
  return {
    onlineManager,
    useAccounts: () => ({ accounts, ...query }),
    useCategories: () => ({ categories, ...query }),
    useBudgetMutations: () => ({
      createBudgetMutation: { mutateAsync: mocks.create, isPending: false },
      updateBudgetMutation: { mutateAsync: mocks.update, isPending: false },
    }),
  };
});
vi.mock('@/components/layout/AppScreen', () => ({ AppScreen: 'app-screen' }));
vi.mock('@/components/CurrencyInput', () => ({ CurrencyInput: 'currency' }));
vi.mock('@/features/settings/useMobileUserPreferences', () => ({
  useMobileUserPreferences: () => ({ defaultCurrency: 'GBP' }),
}));
vi.mock('./components/BudgetStateCard', () => ({ BudgetStateCard: 'card' }));
vi.mock('./components/CategorySelectionSheet', () => ({
  CategorySelectionSheet: 'category-sheet',
}));

import BudgetFormScreen from './screens/BudgetFormScreen';

const budget = {
  id: 'budget',
  name: 'Eating',
  amount: 250,
  currency: 'USD',
  colour: '#123456',
  icon: 'IconTag',
  categories: ['food'],
} as BudgetDto;

const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer;
const inputs = () => renderer.root.findAllByType(host('text-input'));
const currency = () =>
  renderer.root.findByType(host('currency')).props as Record<string, unknown>;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mocks.update.mockReset().mockResolvedValue(budget);
});
afterEach(() => act(() => renderer.unmount()));

it('fills the form with a budget that loads later, and saves it', async () => {
  act(() => {
    renderer = create(<BudgetFormScreen isLoading />);
  });
  act(() => renderer.update(<BudgetFormScreen budget={budget} />));
  expect(inputs().map(({ props }) => props.value)).toEqual(['Eating', '250']);
  expect(Object.values(currency())).toContain('USD');

  // A refetch doesn't replace what the form shows.
  const changed = { ...budget, name: 'Changed', categories: [] };
  act(() => renderer.update(<BudgetFormScreen budget={changed} />));
  expect(inputs()[0].props.value).toBe('Eating');

  await act(async () => inputs()[0].props.onChangeText('Food'));
  act(() => renderer.update(<BudgetFormScreen budget={{ ...budget }} />));
  expect(inputs()[0].props.value).toBe('Food');
  await act(async () =>
    renderer.root
      .findAllByType(host('luna-button'))
      .find(({ props }) => props.children === 'Save changes')!
      .props.onClick(),
  );
  expect(mocks.update).toHaveBeenCalledWith({
    id: 'budget',
    // Not the rest: it may have changed on another device.
    request: { name: 'Food' },
  });
});

it('puts back a name that a failed save may have stored', async () => {
  act(() => {
    renderer = create(<BudgetFormScreen budget={budget} />);
  });
  const save = () =>
    act(async () =>
      renderer.root
        .findAllByType(host('luna-button'))
        .find(({ props }) => props.children === 'Save changes')!
        .props.onClick(),
    );
  await act(async () => inputs()[0].props.onChangeText('Food'));
  mocks.update.mockRejectedValueOnce(new Error('No answer'));
  await save();

  await act(async () => inputs()[0].props.onChangeText('Eating'));
  await save();
  expect(mocks.update).toHaveBeenLastCalledWith({
    id: 'budget',
    request: { name: 'Eating' },
  });
});

it('fills a form that was already open with the budget', () => {
  act(() => {
    renderer = create(<BudgetFormScreen />);
  });
  expect(Object.values(currency())).toContain('GBP');
  act(() => renderer.update(<BudgetFormScreen budget={budget} />));
  expect(inputs().map(({ props }) => props.value)).toEqual(['Eating', '250']);
  expect(Object.values(currency())).toContain('USD');
});

it('shows no form for a budget that cannot load without a connection', () => {
  act(() => {
    renderer = create(<BudgetFormScreen isOffline />);
  });
  expect(inputs()).toEqual([]);
  expect(renderer.root.findByType(host('card')).props.title).toBe(
    'You’re offline',
  );
});

it('starts a new budget with the preferred currency', () => {
  act(() => {
    renderer = create(<BudgetFormScreen />);
  });
  expect(inputs().map(({ props }) => props.value)).toEqual(['', '']);
  expect(Object.values(currency())).toContain('GBP');
});
