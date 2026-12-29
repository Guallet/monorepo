import type { TFunction } from 'i18next';
import { z } from 'zod';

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
    date: z.date(),
    categoryId: z.string().optional().nullable(),
  });
}
