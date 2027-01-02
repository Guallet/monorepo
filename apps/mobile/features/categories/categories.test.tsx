import { ApiError } from '@guallet/api-client';
import { onlineManager } from '@guallet/api-react';
import { QueryClient } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { act, type ReactTestRenderer } from 'react-test-renderer';
import { host, renderScreen, until } from '@/test/screen';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn() }));
vi.mock('react-native', () => ({
  ActivityIndicator: 'activity-indicator',
  Keyboard: { dismiss: vi.fn() },
  KeyboardAvoidingView: 'view',
  Platform: { OS: 'ios' },
  Pressable: 'pressable',
  RefreshControl: 'refresh-control',
  ScrollView: 'scroll-view',
  Text: 'text',
  View: 'view',
  StyleSheet: { create: (styles: unknown) => styles, hairlineWidth: 1 },
}));
vi.mock('expo-router', () => {
  const router = { back: mocks.back, push: mocks.push };
  return { useRouter: () => router };
});
vi.mock('expo-router/react-navigation', () => ({
  usePreventRemove: vi.fn(),
}));
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useAlert: () => vi.fn(),
    useTheme: () => DefaultTheme,
    BottomSheet: 'bottom-sheet',
    Button: 'luna-button',
    ColorPicker: 'color-picker',
    IconPicker: 'icon-picker',
    KeyboardAwareScrollView: 'scroll-view',
    TextInput: 'text-input',
  };
});
vi.mock('@guallet/luna-mobile/icons', () => ({
  CategoryIcon: 'icon',
  ChevronDownIcon: 'icon',
  ChevronRightIcon: 'icon',
  DeleteIcon: 'icon',
  EditIcon: 'icon',
}));
vi.mock('@/components/layout/AppScreen', () => ({ AppScreen: 'app-screen' }));
vi.mock('@/components/category-picker/CategoryPicker', () => ({
  CategoryPicker: 'category-picker',
}));

import CategoryFormScreen from './screens/CategoryFormScreen';
import CategoryListScreen from './screens/CategoryListScreen';

const category = (
  id: string,
  name: string,
  parentId: string | null = null,
) => ({
  id,
  name,
  parentId,
  icon: 'IconTag',
  colour: '#123456',
});
const food = category('food', 'Food');
const groceries = category('groceries', 'Groceries', 'food');
const travel = category('travel', 'Travel');

const api = {
  categories: {
    getAll: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    seedDefaults: vi.fn(),
  },
};

let renderer: ReactTestRenderer;
let queryClient: QueryClient;

const show = (screen: ReactElement) => {
  renderer = renderScreen(screen, queryClient, api);
};
const text = () =>
  renderer.root
    .findAllByType(host('text'))
    .map(({ props }) => String(props.children))
    .join('\n');
const button = (label: string) =>
  renderer.root
    .findAllByType(host('luna-button'))
    .find(
      (node) =>
        node.props.children === label ||
        node
          .findAllByType(host('text'))
          .some(({ props }) => props.children === label),
    );
const press = (label: string) =>
  act(async () => {
    button(label)!.props.onClick();
  });
const nameInput = () => renderer.root.findByType(host('text-input'));
const type = (value: string) =>
  act(async () => nameInput().props.onChangeText(value));
const openForm = async (id?: string) => {
  show(<CategoryFormScreen categoryId={id} />);
  await until(() => expect(nameInput()).toBeDefined());
};

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mocks.back.mockReset();
  mocks.push.mockReset();
  for (const mock of Object.values(api.categories)) {
    mock.mockReset().mockResolvedValue(undefined);
  }
  api.categories.getAll.mockResolvedValue([food, groceries, travel]);
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
});
afterEach(() => {
  act(() => renderer.unmount());
  queryClient.clear();
  onlineManager.setOnline(true);
  vi.restoreAllMocks();
});

it('does not offer to seed categories before the offline list loads', async () => {
  onlineManager.setOnline(false);
  show(<CategoryListScreen />);
  await until(() => expect(text()).toContain('You’re offline'));
  expect(button('Create default categories')).toBeUndefined();
  onlineManager.setOnline(true);
  await until(() => expect(text()).toContain('Food'));
});

it('creates the default categories when there are none', async () => {
  api.categories.getAll.mockResolvedValue([]);
  show(<CategoryListScreen />);
  await until(() => expect(text()).toContain('No categories yet'));

  api.categories.seedDefaults.mockRejectedValueOnce(new Error('offline'));
  await press('Create default categories');
  await until(() =>
    expect(text()).toContain('Couldn’t create the categories. Try again.'),
  );

  api.categories.getAll.mockResolvedValue([food]);
  await press('Create default categories');
  await until(() => expect(text()).toContain('Food'));
  expect(button('Create default categories')).toBeUndefined();
});

it.each(['list', 'form'])(
  'does not wait for a connection to make a change: %s',
  async (screen) => {
    if (screen === 'list') {
      api.categories.getAll.mockResolvedValue([]);
      show(<CategoryListScreen />);
      await until(() => expect(text()).toContain('No categories yet'));
      onlineManager.setOnline(false);
      await press('Create default categories');
    } else {
      await openForm('travel');
      await type('Trips');
      onlineManager.setOnline(false);
      await press('Save changes');
    }
    await until(() => expect(text()).toContain('You’re offline. Connect'));
    expect(api.categories.seedDefaults).not.toHaveBeenCalled();
    expect(api.categories.update).not.toHaveBeenCalled();
  },
);

it('shows subcategories under their parent, and finds them', async () => {
  show(<CategoryListScreen />);
  await until(() => expect(text()).toContain('Travel'));
  expect(text()).not.toContain('Groceries');

  await type('groc');
  expect(text()).toContain('Food');
  expect(text()).toContain('Groceries');
  expect(text()).not.toContain('Travel');

  await type('nothing');
  expect(text()).toContain('No categories found');
});

it('creates a category once it has a name', async () => {
  await openForm();
  await press('Create category');
  expect(nameInput().props.error).toBe('Enter a category name.');
  expect(api.categories.create).not.toHaveBeenCalled();

  await type('  Pets ');
  act(() =>
    renderer.root.findByType(host('category-picker')).props.onChange('food'),
  );
  await press('Create category');
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
  expect(api.categories.create).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'Pets', parentId: 'food' }),
  );
});

it('edits a category, and keeps the form when it cannot be saved', async () => {
  await openForm('groceries');
  expect(nameInput().props.value).toBe('Groceries');
  await type('Supermarket');
  api.categories.update.mockRejectedValueOnce(new ApiError('', 429));
  await press('Save changes');
  await until(() => expect(text()).toContain('Too many requests.'));
  expect(mocks.back).not.toHaveBeenCalled();

  await press('Save changes');
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
  expect(api.categories.update).toHaveBeenLastCalledWith({
    id: 'groceries',
    // Not the rest: it may have changed on another device.
    dto: { name: 'Supermarket' },
  });
});

it('puts back a name that a failed save may have stored', async () => {
  await openForm('groceries');
  await type('Supermarket');
  api.categories.update.mockRejectedValueOnce(new Error('No answer'));
  await press('Save changes');
  await until(() => expect(api.categories.update).toHaveBeenCalledOnce());

  await type('Groceries');
  await press('Save changes');
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
  expect(api.categories.update).toHaveBeenLastCalledWith({
    id: 'groceries',
    dto: { name: 'Groceries' },
  });
});

it('deletes a category only after a confirmation', async () => {
  await openForm('travel');
  const sheet = () => renderer.root.findByType(host('bottom-sheet'));
  expect(sheet().props.isOpen).toBe(false);

  await press('Delete category');
  expect(sheet().props.isOpen).toBe(true);
  expect(api.categories.delete).not.toHaveBeenCalled();

  const confirm = sheet().findAllByType(host('luna-button'))[0];
  await act(async () => confirm.props.onClick());
  await until(() => expect(mocks.back).toHaveBeenCalledOnce());
  expect(api.categories.delete).toHaveBeenCalledWith('travel');
});

it('asks to move the subcategories before deleting their parent', async () => {
  await openForm('food');
  await press('Delete category');
  expect(text()).toContain(
    'Move or delete the subcategories in this category first.',
  );
  const actions = renderer.root
    .findByType(host('bottom-sheet'))
    .findAllByType(host('luna-button'));
  expect(actions.map(({ props }) => props.children)).toEqual(['Keep category']);
});

it('is not changed by a category that was edited elsewhere', async () => {
  await openForm('travel');
  await act(async () => nameInput().props.onBlur());
  api.categories.getAll.mockResolvedValue([category('travel', 'Trips')]);
  await act(() => queryClient.invalidateQueries());
  await until(() => expect(api.categories.getAll).toHaveBeenCalledTimes(2));

  expect(nameInput().props.value).toBe('Travel');
  expect(button('Save changes')!.props.disabled).toBe(true);
});
