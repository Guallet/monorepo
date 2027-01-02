import { calculateSalary } from '@guallet/calculators';
import type { ElementType } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Keyboard: { dismiss: vi.fn() },
  Pressable: 'pressable',
  StyleSheet: { create: (styles: unknown) => styles },
  Switch: 'switch',
  Text: 'text',
  View: 'view',
}));
vi.mock('expo-image', () => ({ Image: 'image' }));
const appearance = vi.hoisted(() => ({ mode: 'light' }));
vi.mock('@guallet/luna-mobile', async () => {
  const { DarkTheme, DefaultTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useTheme: () => (appearance.mode === 'dark' ? DarkTheme : DefaultTheme),
    useThemeMode: () => appearance.mode,
    Button: 'luna-button',
    KeyboardAwareScrollView: 'scroll-view',
    TextInput: 'text-input',
  };
});
vi.mock('@guallet/luna-mobile/icons', () => ({ BuildingBankIcon: 'icon' }));
vi.mock('@/components/layout/AppScreen', () => ({ AppScreen: 'app-screen' }));
vi.mock('@/components/ui/SelectionSheet', () => ({
  SelectionSheet: 'selection-sheet',
}));
vi.mock('@/features/institutions/institutions', () => ({
  institutionInitials: vi.fn(),
}));

import {
  DarkTheme,
  DefaultTheme,
} from '../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme';
import { SalaryCalculatorScreen } from './SalaryCalculatorScreen';
import { getSalaryBreakdown } from './salaryBreakdown';
import { groupPounds, parsePercentage, parsePounds } from './salaryInput';

const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer;
const labels = () =>
  renderer.root
    .findAll(({ type, props }) => type === host('view') && props.accessible)
    .map(({ props }) => props.accessibilityLabel as string);
const byLabel = (type: string, label: string) =>
  renderer.root
    .findAllByType(host(type))
    .find(({ props }) => props.accessibilityLabel === label)!;
const type = (label: string, text: string) =>
  act(() => byLabel('text-input', label).props.onChangeText(text));
const choose = (label: string) =>
  act(() => byLabel('pressable', label).props.onPress());

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  act(() => {
    renderer = create(<SalaryCalculatorScreen />);
  });
});
afterEach(() => {
  act(() => renderer.unmount());
  appearance.mode = 'light';
  vi.unstubAllGlobals();
});

it('shows the pay and every deduction, in the chosen period', async () => {
  expect(labels()).toEqual([
    'Take-home pay: £2,393.30 a month, £28,719.60 a year · £552.30 a week',
    'Gross income: £2,916.67',
    'Income tax: −£373.83',
    'Basic rate (20%): −£373.83',
    'National Insurance: −£149.53',
    'NI Standard rate (8%): −£149.53',
    'Take-home pay: £2,393.30',
  ]);
  choose('Show the breakdown: Annual');
  expect(labels()).toContain('Income tax: −£4,486.00');
  choose('Show the breakdown: Weekly');
  expect(labels()).toContain('Take-home pay: £552.30');

  type('Gross income in pounds', '');
  type('Gross income in pounds', '35000');
  expect(labels()).toContain('Take-home pay: £552.30');
});

it('uses each input', () => {
  type('Gross income in pounds', '3000');
  expect(byLabel('text-input', 'Gross income in pounds').props.value).toBe(
    '3,000',
  );
  choose('Income frequency: Monthly');
  act(() => renderer.root.findByType(host('switch')).props.onValueChange(true));
  choose('Pension contribution: Relief at source');
  type('Contribution as a percentage', '5,5');
  act(() =>
    renderer.root.findByType(host('selection-sheet')).props.onSelect('plan4'),
  );

  const result = calculateSalary({
    grossIncome: 3000,
    incomeFrequency: 'monthly',
    isScotland: true,
    pensionType: 'reliefAtSource',
    pensionMode: 'percentage',
    pensionValue: 5.5,
    studentLoanPlan: 'plan4',
  });
  expect(labels().slice(1)).toEqual(
    getSalaryBreakdown(result, 'monthly').map(
      ({ label, amount }) => `${label}: ${amount}`,
    ),
  );
  expect(labels().join()).toContain('Starter rate (19%)');
  expect(labels().join()).toContain('Student loan');
  expect(JSON.stringify(renderer.toJSON())).toContain('HMRC adds £396.00');
});

it('rejects decimal-comma pastes in both whole-pound inputs', () => {
  type('Gross income in pounds', '12,50');
  expect(labels()).toEqual([]);
  type('Gross income in pounds', '35,000');
  choose('Pension contribution: Salary sacrifice');
  choose('Contribution in: £ per year');
  type('Contribution in pounds per year', '12,50');
  expect(labels()).toEqual([]);
  expect(
    byLabel('text-input', 'Contribution in pounds per year').props.value,
  ).toBe('12,50');
});

it('hides the results while an amount is wrong', () => {
  type('Gross income in pounds', '-5');
  expect(labels()).toEqual([]);
  expect(byLabel('text-input', 'Gross income in pounds').props.error).toContain(
    'whole pounds',
  );
  type('Gross income in pounds', '0');
  expect(labels()).toContain('Take-home pay: £0.00');

  choose('Pension contribution: Salary sacrifice');
  expect(labels()).toEqual([]);
  type('Contribution as a percentage', '500');
  expect(
    byLabel('text-input', 'Contribution as a percentage').props.error,
  ).toContain('between 0 and 100');
  type('Contribution as a percentage', '5');
  expect(labels()).not.toEqual([]);
  choose('Contribution in: £ per year');
  expect(
    byLabel('text-input', 'Contribution in pounds per year').props.value,
  ).toBe('');
  expect(labels()).toEqual([]);
  type('Gross income in pounds', '35000');
  type('Contribution in pounds per year', '3000');
  expect(labels()).toContain('Pension contribution: −£250.00');

  type('Contribution in pounds per year', 'x');
  choose('Pension contribution: None');
  expect(labels()).not.toEqual([]);
});

it.each([
  ['100', 100],
  ['0', 0],
  ['12,25', 12.25],
  ['100.01', null],
  ['-1', null],
  ['', null],
  ['1.234', null],
])('reads a pension of %s percent', (text, expected) => {
  expect(parsePercentage(text)).toBe(expected);
});

it.each([
  ['1,000,000,000', 1_000_000_000],
  ['1,000,000,001', null],
  ['1,00', null],
  ['10.5', null],
  ['-10', null],
  ['', null],
])('reads an income of %s', (text, expected) => {
  expect(parsePounds(text)).toBe(expected);
});

it('keeps pasted decimal commas invalid for whole pounds', () => {
  expect(parsePounds(groupPounds('12,50', '35,000'))).toBeNull();
  expect(groupPounds('12,3456', '12,345')).toBe('123,456');
  expect(groupPounds('12,34', '12,345')).toBe('1,234');
});

it.each([
  ['a digit in the middle', '35,1000', '35,000', '351,000'],
  ['a digit at the start', '135,000', '35,000', '135,000'],
  ['a digit that adds a group', '1235,000', '235,000', '1,235,000'],
  ['a deletion in the middle', '1,34,567', '1,234,567', '134,567'],
  ['a deletion at the start', ',567', '1,567', '567'],
  ['a deleted first separator', '1234,567', '1,234,567', '234,567'],
  ['a deleted second separator', '1,234567', '1,234,567', '123,567'],
  ['no change', '35,000', '35,000', '35,000'],
])('groups the thousands after %s', (_edit, text, previous, expected) => {
  expect(groupPounds(text, previous)).toBe(expected);
});

it('does not regroup text that replaces the amount', () => {
  expect(groupPounds('1,2345', '35,000')).toBe('1,2345');
  expect(groupPounds('12,50', '12,999')).toBe('12,50');
});

it('groups the thousands while typing', () => {
  expect(
    ['', '5', '1234', '12,3456', '1.5'].map((text) => groupPounds(text)),
  ).toEqual(['', '5', '1,234', '12,3456', '1.5']);
});

it.each([
  // Typed faster than the separators are written.
  ['1,23456', '12,345', '123,456'],
  ['12,345678', '12,345', '12,345,678'],
  // A selection deleted.
  ['35,', '35,000', '35'],
  ['1,2367', '1,234,567', '12,367'],
  ['050,000', '1,050,000', '050,000'],
  ['035', '0', '35'],
  ['1,', '1,2', '1'],
  // Pasted over another number.
  ['12,50', '125,000', '12,50'],
])('writes %s after %s as %s', (text, previous, expected) => {
  expect(groupPounds(text, previous)).toBe(expected);
});

it('does not read a dot for thousands as a decimal', () => {
  expect(parsePounds('35.000')).toBeNull();
  expect(parsePounds('35000.00')).toBe(35_000);
});

it('shows a negative pay in red', () => {
  const colorsOf = (label: string) =>
    renderer.root
      .findAll(
        ({ type, props }) =>
          type === host('view') &&
          props.accessibilityLabel?.startsWith(`${label}: `),
      )
      .map((row) => row.findAllByType(host('text')))
      .flatMap((texts) => texts.map(({ props }) => props.style))
      .filter((style) => style?.fontVariant)
      .map((style) => style.color);
  const success = DefaultTheme.colors.support.dark;
  const { error } = DefaultTheme.colors.status;
  expect(colorsOf('Take-home pay')).toEqual([success, success]);

  type('Gross income in pounds', '50000');
  choose('Pension contribution: Relief at source');
  type('Contribution as a percentage', '100');
  expect(labels()[0]).toContain('-£480.40 a year');
  expect(colorsOf('Take-home pay')).toEqual([error, error]);
  expect(colorsOf('Gross income')).toEqual([success]);
});

it('shows the same monthly pay in both places', () => {
  type('Gross income in pounds', '50315');
  expect(labels()[0]).toContain('£3,311.68 a month');
  expect(labels()).toContain('Take-home pay: £3,311.68');
});

it('says what to enter after changing how the pension is set', () => {
  choose('Pension contribution: Salary sacrifice');
  type('Contribution as a percentage', '5');
  choose('Contribution in: £ per year');
  expect(
    byLabel('text-input', 'Contribution in pounds per year').props.error,
  ).toContain('yearly amount');
});

it.each([
  ['a paste over everything', [{ start: 0, end: 6 }], '35,00'],
  [
    'the same, with the cursor reported first',
    [
      { start: 0, end: 6 },
      { start: 5, end: 5 },
    ],
    '35,00',
  ],
  ['a deletion', [{ start: 6, end: 6 }], '3,500'],
  [
    'a deletion after a selection',
    [
      { start: 0, end: 6 },
      { start: 6, end: 6 },
    ],
    '3,500',
  ],
  ['a deleted selection', [{ start: 5, end: 6 }], '3,500'],
])('tells %s apart', (_edit, selections, expected) => {
  const income = () => byLabel('text-input', 'Gross income in pounds').props;
  act(() => {
    for (const selection of selections) {
      income().onSelectionChange({ nativeEvent: { selection } });
    }
    income().onChangeText('35,00');
  });
  expect(income().value).toBe(expected);
});

it.each([
  ['typing over the end', '35,5', '35,000', { start: 3, end: 6 }, '355'],
  [
    'typing over the middle',
    '1,29567',
    '1,234,567',
    { start: 3, end: 6 },
    '129,567',
  ],
  ['pasting over everything', '1234', '1,234', { start: 0, end: 5 }, '1,234'],
  ['pasting a decimal', '35,50', '35,000', { start: 2, end: 6 }, '35,50'],
])(
  'writes the amount after %s',
  (_edit, text, previous, selection, expected) => {
    const cursor = text.length - (previous.length - selection.end);
    // Android can report the cursor first.
    for (const selections of [
      [selection],
      [selection, { start: cursor, end: cursor }],
    ]) {
      expect(groupPounds(text, previous, selections)).toBe(expected);
    }
  },
);

it.each([
  ['backspace', '35000', '35,000', [3], '3,000'],
  [
    'backspace, with the cursor reported first',
    '35000',
    '35,000',
    [3, 2],
    '3,000',
  ],
  ['forward delete', '35000', '35,000', [2], '3,500'],
  [
    'forward delete, with the cursor reported first',
    '35000',
    '35,000',
    [2, 2],
    '3,500',
  ],
  [
    'forward delete after moving the cursor',
    '35000',
    '35,000',
    [6, 2],
    '3,500',
  ],
  [
    'backspace on the second separator',
    '1,234567',
    '1,234,567',
    [6],
    '123,567',
  ],
  ['forward delete on the second one', '1,234567', '1,234,567', [5], '123,467'],
])(
  'deletes the digit next to a separator with %s',
  (_key, text, previous, cursors, expected) => {
    const selections = cursors.map((start) => ({ start, end: start }));
    expect(groupPounds(text, previous, selections)).toBe(expected);
  },
);

it('shows the pay in a light green in dark mode', () => {
  appearance.mode = 'dark';
  type('Gross income in pounds', '50000');
  const amounts = renderer.root.findAll(
    ({ type: name, props }) =>
      name === host('text') &&
      props.style?.fontWeight === '700' &&
      String(props.children).startsWith('£'),
  );
  const light = DarkTheme.colors.support.primary;
  // The pay, the gross income and the last row.
  expect(amounts.map(({ props }) => props.style.color)).toEqual([
    light,
    light,
    light,
  ]);
});

it.each([
  ['30,000', '0,000', '40,000', 40_000],
  ['1,050,000', ',050,000', '2050,000', 2_050_000],
])('changes the first digit of %s', (previous, deleted, typed, expected) => {
  const left = groupPounds(deleted, previous);
  expect(left).toBe(deleted.replace(/^,/, ''));
  expect(parsePounds(groupPounds(typed, left))).toBe(expected);
});

it('reads what is left of an amount', () => {
  expect(parsePounds('050,000')).toBe(50_000);
  expect(parsePounds('0,000')).toBe(0);
  expect(parsePounds('0,50')).toBeNull();
});
