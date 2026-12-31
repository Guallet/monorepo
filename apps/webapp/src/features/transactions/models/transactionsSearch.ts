import dayjs from 'dayjs';
import { z } from 'zod';
import type { FilterData } from '../components/TransactionsFilter/FilterData';

/** Search params of the transaction list. */
export const transactionsSearchSchema = z.object({
  page: z.number().optional().default(1),
  pageSize: z.number().optional().default(50),
  accounts: z.array(z.string()).nullable().optional(),
  categories: z.array(z.string()).nullable().optional(),
  dateRange: z
    .object({
      startDate: z.iso.date(),
      endDate: z.iso.date(),
    })
    .nullable()
    .optional(),
});

export type TransactionsSearch = z.infer<typeof transactionsSearchSchema>;

/**
 * The range as local dates, which the date picker and the API client use.
 * `new Date('YYYY-MM-DD')` would be the day before, west of UTC.
 */
export function parseDateRange(range: TransactionsSearch['dateRange']) {
  return range
    ? {
        startDate: dayjs(range.startDate).toDate(),
        endDate: dayjs(range.endDate).toDate(),
      }
    : null;
}

/** The search params for new filters: a filter without a value is removed. */
export function applyFilters(
  search: TransactionsSearch,
  { selectedAccounts, selectedCategories, dateRange }: FilterData,
): TransactionsSearch {
  return {
    ...search,
    // The current page may not exist in the new results.
    page: 1,
    accounts: selectedAccounts?.length
      ? selectedAccounts.map((account) => account.id)
      : undefined,
    categories: selectedCategories?.length
      ? selectedCategories.map((category) => category.id)
      : undefined,
    dateRange: dateRange
      ? {
          startDate: dayjs(dateRange.startDate).format('YYYY-MM-DD'),
          endDate: dayjs(dateRange.endDate).format('YYYY-MM-DD'),
        }
      : undefined,
  };
}
