import { AccountTypeDto, type AccountDto } from '@guallet/api-client';
import type { ElementType } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  saved: vi.fn(),
}));
vi.mock('react-native', () => ({
  FlatList: 'flat-list',
  Platform: { OS: 'ios' },
  Pressable: 'pressable',
  Text: 'text',
  View: 'view',
  StyleSheet: { create: (styles: unknown) => styles, hairlineWidth: 1 },
}));
vi.mock('@guallet/luna-mobile', async () => {
  const { DefaultTheme } =
    await import('../../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return {
    useTheme: () => DefaultTheme,
    BottomSheet: 'bottom-sheet',
    Button: 'luna-button',
    KeyboardAwareScrollView: 'scroll-view',
    TextInput: 'text-input',
  };
});
vi.mock('@guallet/api-react', () => ({
  useAccountMutations: () => ({
    createAccountMutation: { mutateAsync: mocks.create, isPending: false },
    updateAccountMutation: { mutateAsync: mocks.update, isPending: false },
  }),
  useInstitutions: () => ({ institutions: [] }),
}));
vi.mock('@/components/CurrencyInput', () => ({ CurrencyInput: 'currency' }));
vi.mock('@/features/settings/useMobileUserPreferences', () => ({
  useMobileUserPreferences: () => ({ defaultCurrency: 'GBP' }),
}));
vi.mock('./AccountTypeIcon', () => ({ AccountTypeIcon: 'icon' }));

import { AccountForm } from './AccountForm';

const card = {
  id: 'card',
  name: 'Visa',
  type: AccountTypeDto.CREDIT_CARD,
  currency: 'GBP',
  balance: { amount: -20, currency: 'GBP' },
  institutionId: null,
  properties: { accountNumber: '', interestRate: 20, creditLimit: 1000 },
} as AccountDto;

const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer;

const show = (account?: AccountDto) =>
  act(async () => {
    renderer = create(
      <AccountForm
        account={account}
        onCancel={vi.fn()}
        onSaved={mocks.saved}
      />,
    );
  });
const inputs = () => renderer.root.findAllByType(host('text-input'));
const labels = () => inputs().map(({ props }) => props.label);
const type = (label: string, text: string) =>
  act(async () =>
    inputs()
      .find(({ props }) => props.label === label)!
      .props.onChangeText(text),
  );
const press = (label: string) =>
  act(async () =>
    renderer.root
      .findAllByType(host('luna-button'))
      .find(({ props }) => props.children === label)!
      .props.onClick(),
  );
const selectType = (label: string) =>
  act(async () =>
    renderer.root
      .findAllByType(host('pressable'))
      .find((node) =>
        node
          .findAllByType(host('text'))
          .some(({ props }) => props.children === label),
      )!
      .props.onPress(),
  );
const errors = () =>
  inputs()
    .map(({ props }) => props.error)
    .filter(Boolean);

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.create.mockResolvedValue({ id: 'new' });
  mocks.update.mockResolvedValue(card);
});
afterEach(() => act(() => renderer.unmount()));

it('creates an account with the details of its type', async () => {
  await show();
  await type('Account name', ' Mastercard ');
  await selectType('Credit card');
  expect(labels()).not.toContain('Sort code');
  await type('Current balance', '-12,5');
  await type('Credit limit', '1500');
  await press('Add account');

  expect(mocks.create).toHaveBeenCalledWith({
    request: {
      name: 'Mastercard',
      type: AccountTypeDto.CREDIT_CARD,
      currency: 'GBP',
      initial_balance: -12.5,
      create_balance_transaction: true,
      properties: {
        accountNumber: '',
        interestRate: null,
        creditLimit: 1500,
        cycleDay: null,
      },
    },
  });
  expect(mocks.saved).toHaveBeenCalledWith({ id: 'new' });
});

it('sends nothing until the values are valid', async () => {
  await show();
  await selectType('Credit card');
  await type('Billing cycle day', '40');
  await press('Add account');

  expect(errors()).toEqual([
    'Enter an account name.',
    'Enter a day between 1 and 31.',
  ]);
  expect(mocks.create).not.toHaveBeenCalled();
});

it('ignores a wrong value of a type that is no longer selected', async () => {
  await show();
  await type('Account name', 'Savings');
  await selectType('Credit card');
  await type('Billing cycle day', '40');
  await selectType('Savings account');
  await press('Add account');

  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.create.mock.lastCall?.[0].request.properties).toBeNull();
});

it('updates only the name when nothing else was edited', async () => {
  await show(card);
  await type('Account name', 'Visa Gold');
  await press('Save changes');

  expect(mocks.update).toHaveBeenCalledWith({
    id: 'card',
    request: {
      name: 'Visa Gold',
      type: AccountTypeDto.CREDIT_CARD,
      currency: 'GBP',
      institution_id: null,
    },
  });
});

it('keeps the other details when one of them is edited', async () => {
  await show(card);
  await type('Credit limit', '2000');
  await press('Save changes');

  expect(mocks.update.mock.lastCall?.[0].request.properties).toEqual({
    accountNumber: '',
    interestRate: 20,
    creditLimit: 2000,
    cycleDay: null,
  });
});

it('keeps a detail that changed elsewhere while the form was open', async () => {
  await show(card);
  await type('Interest rate (%)', '25');
  const latest = {
    ...card,
    properties: { ...card.properties, creditLimit: 3000 },
  } as AccountDto;
  await act(async () =>
    renderer.update(
      <AccountForm account={latest} onCancel={vi.fn()} onSaved={mocks.saved} />,
    ),
  );
  await press('Save changes');

  expect(mocks.update.mock.lastCall?.[0].request.properties).toEqual({
    accountNumber: '',
    interestRate: 25,
    creditLimit: 3000,
    cycleDay: null,
  });
});

it('does not save when the keyboard of the balance is closed', async () => {
  await show();
  await type('Account name', 'Everyday');
  const balance = inputs().find(
    ({ props }) => props.label === 'Current balance',
  )!;
  await act(async () => balance.props.onSubmitEditing?.());
  expect(mocks.create).not.toHaveBeenCalled();
});

it('keeps a saved value that the form would refuse', async () => {
  await show({
    ...card,
    properties: { ...card.properties, creditLimit: -500 },
  } as AccountDto);
  await type('Account name', 'Visa Gold');
  await press('Save changes');
  expect(mocks.update).toHaveBeenCalledOnce();

  await type('Credit limit', '-600');
  await press('Save changes');
  expect(errors()).toEqual(['Enter a number of zero or more.']);
  expect(mocks.update).toHaveBeenCalledOnce();
});

it('removes the details of the old type', async () => {
  await show(card);
  await selectType('Investment');
  await press('Save changes');

  expect(mocks.update.mock.lastCall?.[0].request.properties).toBeNull();
});

it('keeps the form open and says so when it cannot save', async () => {
  mocks.update.mockRejectedValue(new Error('offline'));
  await show(card);
  await type('Account name', 'Visa Gold');
  await press('Save changes');

  const alerts = renderer.root.findAll(
    ({ type, props }) => type === 'text' && props.accessibilityRole === 'alert',
  );
  expect(alerts).toHaveLength(1);
  expect(mocks.saved).not.toHaveBeenCalled();
});
