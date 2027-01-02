import { expect, it } from 'vitest';
import {
  createTransactionFormSchema,
  getTransactionFormValues,
  toTransactionRequest,
} from './transactionForm';
import { groupTransactionsByDate } from './utils';

const transaction = {
  id: 'transaction',
  accountId: 'account',
  amount: -12.345,
  currency: 'GBP',
  date: new Date('2026-12-30T00:00:00.000Z'),
  description: 'Coffee',
  notes: null,
  categoryId: 'food',
};
const saved = getTransactionFormValues(transaction, 'EUR');

const errors = (changes: Partial<typeof saved>, initial = saved) => {
  const result = createTransactionFormSchema(initial).safeParse({
    ...initial,
    ...changes,
  });
  return Object.fromEntries(
    (result.error?.issues ?? []).map(({ path, message }) => [path[0], message]),
  );
};

it('shows a saved transaction, on its UTC day', () => {
  expect(saved).toEqual({
    type: 'expense',
    accountId: 'account',
    description: 'Coffee',
    notes: '',
    amount: '12.345',
    currency: 'GBP',
    date: new Date(2026, 11, 30),
    categoryId: 'food',
  });
  expect(
    groupTransactionsByDate([transaction], 'DD/MM/YYYY').map(
      ({ title }) => title,
    ),
  ).toEqual(['30/12/2026']);
});

it('sends what it shows', () => {
  expect(toTransactionRequest(saved)).toEqual({
    accountId: 'account',
    description: 'Coffee',
    notes: null,
    amount: -12.345,
    currency: 'GBP',
    date: transaction.date,
    categoryId: 'food',
  });
  expect(
    toTransactionRequest({ ...saved, type: 'income', amount: '7,5' }).amount,
  ).toBe(7.5);
  expect(toTransactionRequest({ ...saved, amount: '0' }).amount).toBe(0);
});

it('says what is wrong', () => {
  expect(errors({}, getTransactionFormValues(undefined, 'GBP'))).toEqual({
    accountId: 'Select an account.',
    description: 'Add a description for this transaction.',
    amount: 'Enter an amount, such as 12.50.',
  });
  for (const amount of ['.', '-1', '1.2.3', '12a', '9007199254740993']) {
    expect(errors({ amount })).toHaveProperty('amount');
  }
  expect(errors({ currency: '' })).toEqual({ currency: 'Select a currency.' });
});

it('checks the decimals of the currency, but not of a saved amount', () => {
  expect(errors({ description: 'Tea' })).toEqual({});
  expect(errors({ amount: '1.234' })).toEqual({
    amount: 'GBP supports up to 2 decimal places.',
  });
  expect(errors({ amount: '1.5', currency: 'JPY' })).toEqual({
    amount: 'JPY supports up to 0 decimal places.',
  });
  expect(errors({ amount: '1,25' })).toEqual({});
});
