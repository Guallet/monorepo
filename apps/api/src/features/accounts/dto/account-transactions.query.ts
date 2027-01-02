import { isISO8601 } from 'class-validator';
import { z } from 'zod';

/** The response has no pages, so the range keeps it bounded. */
const MAX_DAYS = 366;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_AND_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const OFFSET = /(Z|[+-]\d{2}(:?\d{2})?)$/i;

const isoDate = z.string().refine(
  (value) =>
    // Not a month or a year alone, whose last day would be left out.
    (DAY.test(value) || DAY_AND_TIME.test(value)) &&
    isISO8601(value, { strict: true }) &&
    !Number.isNaN(parse(value).getTime()),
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

/**
 * Today everywhere: clocks are up to 14 hours ahead of UTC, and the day of a
 * transaction is stored as its midnight in UTC.
 */
const defaultEnd = () => new Date(Date.now() + 14 * 60 * 60 * 1000);

/** Without an offset, JavaScript would use the time zone of the server. */
const parse = (value: string) =>
  new Date(DAY.test(value) || OFFSET.test(value) ? value : `${value}Z`);

export const accountTransactionsQuerySchema = z
  .object({
    startDate: z.preprocess(emptyAsMissing, isoDate.optional()),
    endDate: z.preprocess(emptyAsMissing, isoDate.optional()),
  })
  .transform((query) => {
    const start = query.startDate ? parse(query.startDate) : undefined;
    let endDate = query.endDate ? parse(query.endDate) : defaultEnd();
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
