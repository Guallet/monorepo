import { isISO8601 } from 'class-validator';
import { z } from 'zod';

/** The response has no pages, so the range keeps it bounded. */
const MAX_DAYS = 366;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_AND_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

const isoDate = z.string().refine(
  (value) =>
    // Not a month or a year alone, whose last day would be left out.
    (DAY.test(value) || DAY_AND_TIME.test(value)) &&
    isISO8601(value, { strict: true }) &&
    !Number.isNaN(Date.parse(value)),
  { message: 'Must be an ISO 8601 date, with or without a time' },
);
const emptyAsMissing = (value: unknown) => (value === '' ? undefined : value);

const startOfMonth = (date: Date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));

/** Days are in UTC, as in the other transaction endpoints. */
function endOfDay(date: Date): Date {
  const end = new Date(date);
  end.setUTCHours(23, 59, 59, 999);
  return end;
}

/**
 * The start of the current month, or of the month of the end when it is
 * earlier: a user behind UTC can still be in the month before.
 */
function defaultStart(end: Date): Date {
  const now = new Date();
  return startOfMonth(end < now ? end : now);
}

/** Now, unless the start is already the next day: the user is ahead of UTC. */
function defaultEnd(start: Date | undefined): Date {
  const now = new Date();
  return start && start > now ? endOfDay(start) : now;
}

export const accountTransactionsQuerySchema = z
  .object({
    startDate: z.preprocess(emptyAsMissing, isoDate.optional()),
    endDate: z.preprocess(emptyAsMissing, isoDate.optional()),
  })
  .transform((query) => {
    const start = query.startDate ? new Date(query.startDate) : undefined;
    let endDate = query.endDate ? new Date(query.endDate) : defaultEnd(start);
    // The last day is included.
    if (query.endDate && DAY.test(query.endDate)) endDate = endOfDay(endDate);
    return { startDate: start ?? defaultStart(endDate), endDate };
  })
  .refine(({ startDate, endDate }) => startDate <= endDate, {
    message: 'startDate must be before or equal to endDate',
    path: ['startDate'],
  })
  .refine(
    ({ startDate, endDate }) =>
      endDate.getTime() - startDate.getTime() <= MAX_DAYS * 24 * 60 * 60 * 1000,
    {
      message: `The range can't be over ${MAX_DAYS} days`,
      path: ['startDate'],
    },
  );

export type AccountTransactionsQuery = z.infer<
  typeof accountTransactionsQuerySchema
>;
