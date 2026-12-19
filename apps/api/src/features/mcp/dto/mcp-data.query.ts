import { z } from 'zod';

/** Upper bound for one page of transactions returned to an AI client. */
export const MCP_MAX_TRANSACTIONS_LIMIT = 200;

/** Longest period an aggregate summary may cover, in days. */
export const MCP_MAX_SUMMARY_DAYS = 366 * 3;

const idList = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.uuid()).min(1).max(100));

const isoDate = z.iso
  .date()
  .transform((value) => new Date(`${value}T00:00:00Z`));

export const mcpTransactionsQuerySchema = z
  .object({
    search: z.string().trim().min(1).max(200).optional(),
    accountIds: idList.optional(),
    categoryIds: idList.optional(),
    uncategorized: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
    startDate: isoDate.optional(),
    endDate: isoDate.optional(),
    minAmount: z.coerce.number().finite().optional(),
    maxAmount: z.coerce.number().finite().optional(),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(MCP_MAX_TRANSACTIONS_LIMIT)
      .default(50),
    offset: z.coerce.number().int().min(0).max(100_000).default(0),
  })
  .refine(
    ({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate,
    { message: 'startDate must not be after endDate', path: ['startDate'] },
  )
  .refine(
    ({ minAmount, maxAmount }) =>
      minAmount === undefined ||
      maxAmount === undefined ||
      minAmount <= maxAmount,
    { message: 'minAmount must not exceed maxAmount', path: ['minAmount'] },
  );

export type McpTransactionsQuery = z.output<typeof mcpTransactionsQuerySchema>;

export const mcpSummaryGroupings = [
  'month',
  'category',
  'month_category',
] as const;
export type McpSummaryGrouping = (typeof mcpSummaryGroupings)[number];

export const mcpSummaryQuerySchema = z
  .object({
    startDate: isoDate,
    endDate: isoDate,
    groupBy: z.enum(mcpSummaryGroupings).default('month'),
    accountIds: idList.optional(),
  })
  .refine(({ startDate, endDate }) => startDate <= endDate, {
    message: 'startDate must not be after endDate',
    path: ['startDate'],
  })
  .refine(
    ({ startDate, endDate }) =>
      (endDate.getTime() - startDate.getTime()) / 86_400_000 <=
      MCP_MAX_SUMMARY_DAYS,
    {
      message: `The period cannot exceed ${MCP_MAX_SUMMARY_DAYS} days`,
      path: ['endDate'],
    },
  );

export type McpSummaryQuery = z.output<typeof mcpSummaryQuerySchema>;

export const mcpBudgetsQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'month must use the YYYY-MM format')
    .optional(),
});

export type McpBudgetsQuery = z.output<typeof mcpBudgetsQuerySchema>;
