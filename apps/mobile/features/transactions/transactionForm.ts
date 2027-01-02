import type { CreateTransactionRequest } from '@guallet/api-client';
import type { Transaction } from '@guallet/api-react';
import { Currency } from '@guallet/money';
import { z } from 'zod';
import { parsePreferenceDate } from '@/utils/formatPreferenceDate';
import { parseTypedAmount } from '@/utils/parseTypedAmount';

export type TransactionFormValues = {
  type: 'expense' | 'income';
  accountId: string;
  description: string;
  notes: string;
  amount: string;
  currency: string;
  date: Date;
  categoryId: string | null;
};

export function getTransactionFormValues(
  transaction: Transaction | undefined,
  defaultCurrency: string,
): TransactionFormValues {
  if (!transaction) {
    return {
      type: 'expense',
      accountId: '',
      description: '',
      notes: '',
      amount: '',
      currency: defaultCurrency,
      date: new Date(),
      categoryId: null,
    };
  }
  return {
    type: transaction.amount < 0 ? 'expense' : 'income',
    accountId: transaction.accountId,
    description: transaction.description,
    notes: transaction.notes ?? '',
    amount: String(Math.abs(transaction.amount)),
    currency: transaction.currency,
    date: parsePreferenceDate(transaction.date),
    categoryId: transaction.categoryId,
  };
}

const isAmount = (text: string, currency?: Currency): boolean => {
  try {
    return parseTypedAmount(text, currency) >= 0;
  } catch {
    return false;
  }
};

/**
 * The amount that a transaction already has is accepted as it is: banks can
 * send more decimals than the currency has.
 */
export const createTransactionFormSchema = (initial: TransactionFormValues) =>
  z
    .object({
      type: z.enum(['expense', 'income']),
      accountId: z.string().min(1, 'Select an account.'),
      description: z
        .string()
        .trim()
        .min(1, 'Add a description for this transaction.'),
      notes: z.string(),
      amount: z.string(),
      currency: z.string(),
      date: z.date(),
      categoryId: z.string().nullable(),
    })
    .superRefine(({ amount, currency: code }, context) => {
      if (!/\d/.test(amount) || !isAmount(amount)) {
        context.addIssue({
          code: 'custom',
          path: ['amount'],
          message: 'Enter an amount, such as 12.50.',
        });
        return;
      }
      if (initial.amount === amount && initial.currency === code) return;

      let currency: Currency;
      try {
        currency = Currency.fromISOCode(code);
      } catch {
        context.addIssue({
          code: 'custom',
          path: ['currency'],
          message: 'Select a currency.',
        });
        return;
      }
      if (isAmount(amount, currency)) return;
      context.addIssue({
        code: 'custom',
        path: ['amount'],
        message: `${code} supports up to ${currency.decimalPlaces} decimal places.`,
      });
    });

/** Transactions are stored by calendar day, at midnight UTC. */
const toTransactionDate = (day: Date): Date =>
  new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()));

export function toTransactionRequest(
  values: TransactionFormValues,
): CreateTransactionRequest {
  const amount = parseTypedAmount(values.amount);
  return {
    accountId: values.accountId,
    description: values.description.trim(),
    notes: values.notes.trim() || null,
    amount: values.type === 'income' ? amount : 0 - amount,
    currency: values.currency,
    date: toTransactionDate(values.date),
    categoryId: values.categoryId,
  };
}
