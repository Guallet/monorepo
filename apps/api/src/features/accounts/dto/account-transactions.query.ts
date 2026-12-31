import { isISO8601 } from 'class-validator';
import { z } from 'zod';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const isoDate = z
  .string()
  .refine((value) => isISO8601(value, { strict: true }), {
    message: 'Must be an ISO 8601 date',
  });
const emptyAsMissing = (value: unknown) => (value === '' ? undefined : value);

function startOfCurrentMonth(): Date {
  const date = new Date();
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  return date;
}

export const accountTransactionsQuerySchema = z
  .object({
    startDate: z.preprocess(emptyAsMissing, isoDate.optional()),
    endDate: z.preprocess(emptyAsMissing, isoDate.optional()),
  })
  .transform(({ startDate, endDate }) => {
    // Days are in UTC, as in the other transaction endpoints. The last one is
    // included, so without a time it means the end of the day.
    const end = endDate ? new Date(endDate) : new Date();
    if (endDate && DAY.test(endDate)) end.setUTCHours(23, 59, 59, 999);
    return {
      startDate: startDate ? new Date(startDate) : startOfCurrentMonth(),
      endDate: end,
    };
  })
  .refine(
    ({ startDate, endDate }) =>
      !Number.isNaN(startDate.getTime()) && !Number.isNaN(endDate.getTime()),
    { message: 'Invalid date' },
  )
  .refine(({ startDate, endDate }) => startDate <= endDate, {
    message: 'startDate must be before or equal to endDate',
    path: ['startDate'],
  });

export type AccountTransactionsQuery = z.infer<
  typeof accountTransactionsQuerySchema
>;
