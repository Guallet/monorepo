import { describe, expect, it } from 'vitest';
import {
  buildCategoryPickerTree,
  selectedCategoryParentIds,
  toggleCategorySelection,
  type CategoryPickerItem,
} from './categoryPicker.utils';

const appearance = { icon: 'IconTag', colour: '#999999' };

const categories: CategoryPickerItem[] = [
  { id: 'food', name: 'Food & drink', parentId: null, ...appearance },
  { id: 'groceries', name: 'Groceries', parentId: 'food', ...appearance },
  { id: 'dining', name: 'Dining out', parentId: 'food', ...appearance },
  { id: 'home', name: 'Home & bills', parentId: null, ...appearance },
  { id: 'rent', name: 'Rent', parentId: 'home', ...appearance },
];

describe('buildCategoryPickerTree', () => {
  it('groups categories into two levels', () => {
    expect(buildCategoryPickerTree(categories)).toEqual([
      { category: categories[0], children: [categories[1], categories[2]] },
      { category: categories[3], children: [categories[4]] },
    ]);
  });

  it('keeps the parent visible when a child matches search', () => {
    expect(buildCategoryPickerTree(categories, 'grocer')).toEqual([
      { category: categories[0], children: [categories[1]] },
    ]);
  });

  it('shows all children when their parent matches search', () => {
    expect(buildCategoryPickerTree(categories, 'food')).toEqual([
      { category: categories[0], children: [categories[1], categories[2]] },
    ]);
  });
});

describe('selectedCategoryParentIds', () => {
  it('expands the parents of selected children without expanding selected parents', () => {
    expect(
      selectedCategoryParentIds(categories, ['groceries', 'rent', 'food']),
    ).toEqual(['food', 'home']);
    expect(selectedCategoryParentIds(categories, ['food'])).toEqual([]);
  });
});

describe('toggleCategorySelection', () => {
  it('adds and removes parent or child IDs independently', () => {
    expect(toggleCategorySelection(['groceries'], 'food')).toEqual([
      'groceries',
      'food',
    ]);
    expect(toggleCategorySelection(['food', 'groceries'], 'food')).toEqual([
      'groceries',
    ]);
  });
});
