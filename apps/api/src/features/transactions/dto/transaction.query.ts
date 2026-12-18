import { z } from 'zod';

/** The most rows one page can hold, so a single request stays bounded. */
export const MAX_TRANSACTIONS_PAGE_SIZE = 1000;

export const transactionsQueryFilterSchema = z
  .object({
    // Query-string values arrive as strings, so coerce before checking.
    page: z.coerce.number().int().min(1).catch(1),
    pageSize: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_TRANSACTIONS_PAGE_SIZE)
      .catch(50),
    accounts: z
      .string()
      .transform((value) => {
        return value.split(',');
      })
      .optional(),
    categories: z
      .string()
      .transform((value) => {
        return value.split(',');
      })
      .optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    // Totals cost an extra aggregate query, so only callers that ask get them.
    includeTotals: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
  })
  .optional();

export type TransactionsQueryFilter = z.infer<
  typeof transactionsQueryFilterSchema
>;
