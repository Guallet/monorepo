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
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useTheme: () => DefaultTheme,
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

import { SalaryCalculatorScreen } from './SalaryCalculatorScreen';
import { getSalaryBreakdown } from './salaryBreakdown';
import {
  DEFAULT_SALARY_INPUT,
  groupPounds,
  parseSalaryInput,
} from './salaryInput';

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
  type('Contribution as a percentage', '5');
  expect(labels()).not.toEqual([]);
  choose('Contribution in: £ per year');
  expect(
    byLabel('text-input', 'Contribution in pounds per year').props.value,
  ).toBe('');
});

it.each([
  ['100', 100],
  ['0', 0],
  ['12.25', 12.25],
  ['100.01', undefined],
  ['-1', undefined],
  ['', undefined],
  ['1.234', undefined],
])('reads a pension of %s percent', (pensionValue, expected) => {
  const { values } = parseSalaryInput({
    ...DEFAULT_SALARY_INPUT,
    pensionType: 'salaryScrifice',
    pensionValue,
  });
  expect(values?.pensionValue).toBe(expected);
});

it.each([
  ['1,000,000,000', 1_000_000_000],
  ['1,000,000,001', undefined],
  ['1,00', undefined],
  ['10.5', undefined],
])('reads an income of %s', (grossIncome, expected) => {
  const { values } = parseSalaryInput({ ...DEFAULT_SALARY_INPUT, grossIncome });
  expect(values?.grossIncome).toBe(expected);
});

it('groups the thousands while typing', () => {
  expect(['', '5', '1234', '12,3456', '1.5'].map(groupPounds)).toEqual([
    '',
    '5',
    '1,234',
    '123,456',
    '1.5',
  ]);
});
