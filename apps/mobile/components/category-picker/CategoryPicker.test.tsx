import type { ElementType } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Pressable: 'pressable',
  ScrollView: 'scroll-view',
  Text: 'text',
  TextInput: 'text-input',
  View: 'view',
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return { useTheme: () => DefaultTheme, BottomSheet: 'bottom-sheet' };
});
vi.mock('@guallet/luna-mobile/icons', () => ({
  CategoryIcon: 'icon',
  ChevronDownIcon: 'icon',
  ChevronRightIcon: 'icon',
  SearchIcon: 'icon',
}));

import { CategoryPicker } from './CategoryPicker';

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
const categories = [
  category('food', 'Food'),
  category('groceries', 'Groceries', 'food'),
  category('travel', 'Travel'),
];

const host = (name: string) => name as unknown as ElementType;
const onChange = vi.fn();
const onConfirm = vi.fn();
let renderer: ReactTestRenderer;

const showSingle = (value: string | null) =>
  act(() => {
    renderer = create(
      <CategoryPicker
        allowClear
        categories={categories}
        onChange={onChange}
        selectionMode="single"
        value={value}
      />,
    );
  });
const pressable = (label: string) =>
  renderer.root
    .findAllByType(host('pressable'))
    .filter(({ props }) => props.accessibilityLabel === label);
const open = () =>
  act(() => renderer.root.findAllByType(host('pressable'))[0].props.onPress());
// The trigger of the picker can have the same name as an option.
const option = (label: string) =>
  pressable(label).find(({ props }) => props.accessibilityRole !== 'button');
const choose = (label: string) => act(() => option(label)!.props.onPress());
const sheet = () => renderer.root.findByType(host('bottom-sheet'));

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  onChange.mockReset();
  onConfirm.mockReset();
});
afterEach(() => act(() => renderer.unmount()));

it('shows the selected category, also when it is a subcategory', () => {
  showSingle('groceries');
  expect(pressable('Groceries')[0].props.accessibilityRole).toBe('button');

  open();
  expect(option('Groceries')!.props.accessibilityState).toEqual({
    checked: true,
  });
  expect(option('Food')!.props.accessibilityState).toEqual({ checked: false });
});

it('searches and selects a category', () => {
  showSingle(null);
  open();
  expect(option('Groceries')).toBeUndefined();

  act(() =>
    renderer.root.findByType(host('text-input')).props.onChangeText('groc'),
  );
  expect(option('Travel')).toBeUndefined();
  choose('Groceries');
  expect(onChange).toHaveBeenCalledWith('groceries');
  expect(sheet().props.isOpen).toBe(false);
});

it('clears the selection', () => {
  showSingle('travel');
  open();
  choose('Uncategorised');
  expect(onChange).toHaveBeenCalledWith(null);
});

it('confirms several categories at once, or none on cancel', () => {
  act(() => {
    renderer = create(
      <CategoryPicker
        categories={categories}
        onConfirm={onConfirm}
        selectionMode="multiple"
        value={['food']}
      />,
    );
  });
  const pressAction = (label: string) =>
    act(() =>
      renderer.root
        .findAllByType(host('pressable'))
        .find((node) =>
          node
            .findAllByType(host('text'))
            .some(({ props }) => props.children === label),
        )!
        .props.onPress(),
    );

  open();
  choose('Travel');
  pressAction('Cancel');
  expect(onConfirm).not.toHaveBeenCalled();

  open();
  choose('Travel');
  pressAction('Done');
  expect(onConfirm).toHaveBeenCalledWith(['food', 'travel']);
});
