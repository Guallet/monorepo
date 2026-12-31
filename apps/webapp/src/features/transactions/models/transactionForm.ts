import type { TFunction } from 'i18next';
import { z } from 'zod';
import dayjs from 'dayjs';

/** Today where the user is, as the `YYYY-MM-DD` date inputs use. */
export function getToday(): string {
  return dayjs().format('YYYY-MM-DD');
}

/**
 * The calendar day of a saved transaction, as `YYYY-MM-DD`. Transactions are
 * stored and listed by UTC day.
 */
export function toTransactionDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Midnight UTC of a `YYYY-MM-DD` day, which is how transactions store it. */
export function fromTransactionDay(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

/** Validation shared by the new and edit transaction screens. */
export function createTransactionFormSchema(t: TFunction) {
  return z.object({
    type: z.enum(['expense', 'income']),
    accountId: z.string().min(2, {
      error: t(
        'screens.transactions.form.validation.account',
        'Select an account',
      ),
    }),
    description: z.string().min(2, {
      error: t(
        'screens.transactions.form.validation.description',
        'Description should have at least 2 letters',
      ),
    }),
    notes: z.string().optional().nullable(),
    amount: z.number().gte(0, {
      error: t(
        'screens.transactions.form.validation.amount',
        'Amount must be zero or greater',
      ),
    }),
    currency: z.string().nullable(),
    date: z.iso.date({
      error: t('screens.transactions.form.validation.date', 'Select a date'),
    }),
    categoryId: z.string().optional().nullable(),
  });
}
