import type { CallToolResult, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { GualletApiError } from './guallet-api.ts';
import type { GualletApiClient, QueryValue } from './guallet-api.ts';

const isoDate = z.iso.date().describe('Date in YYYY-MM-DD format');
const ids = z.array(z.uuid()).min(1).max(100);

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

const AMOUNTS_NOTE =
  'Amounts are decimal strings in the given currency; negative transaction amounts are money out.';

const searchTransactionsInput = z.object({
  search: z
    .string()
    .min(1)
    .max(200)
    .optional()
    .describe('Case-insensitive text to find in the description or notes'),
  accountIds: ids
    .optional()
    .describe('Only these accounts (see list_accounts)'),
  categoryIds: ids
    .optional()
    .describe('Only these categories (see list_categories)'),
  uncategorized: z
    .boolean()
    .optional()
    .describe('Only transactions without a category'),
  startDate: isoDate.optional().describe('First day to include (YYYY-MM-DD)'),
  endDate: isoDate.optional().describe('Last day to include (YYYY-MM-DD)'),
  minAmount: z.number().optional().describe('Minimum signed amount, e.g. -100'),
  maxAmount: z
    .number()
    .optional()
    .describe('Maximum signed amount, e.g. 0 for money out only'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(200)
    .optional()
    .describe('Page size, default 50, max 200'),
  offset: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe('Number of matches to skip'),
});

const summaryInput = z.object({
  startDate: isoDate.describe('First day to include (YYYY-MM-DD)'),
  endDate: isoDate.describe(
    'Last day to include (YYYY-MM-DD); at most about 3 years after startDate',
  ),
  groupBy: z
    .enum(['month', 'category', 'month_category'])
    .optional()
    .describe('How to group the totals, default month'),
  accountIds: ids
    .optional()
    .describe('Only these accounts (see list_accounts)'),
});

const budgetsInput = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional()
    .describe(
      'Month to report spending for (YYYY-MM); defaults to the current month',
    ),
});

/** Registers the read-only Guallet tools, bound to one user's API client. */
export const registerTools = (
  server: McpServer,
  api: GualletApiClient,
  onUnexpectedError?: (error: unknown) => void,
): void => {
  const call = async (
    request: () => Promise<unknown>,
  ): Promise<CallToolResult> => {
    try {
      const data = await request();
      return { content: [{ type: 'text', text: JSON.stringify(data) }] };
    } catch (error) {
      const message = describeExpectedError(error);
      if (message === undefined) {
        onUnexpectedError?.(toReportableError(error));
      }
      return {
        isError: true,
        content: [{ type: 'text', text: message ?? UNEXPECTED_MESSAGE }],
      };
    }
  };

  server.registerTool(
    'get_profile',
    {
      title: 'Get profile',
      description: "The signed-in user's name, email and default currency.",
      annotations: READ_ONLY,
    },
    () => call(() => api.get('profile')),
  );

  server.registerTool(
    'list_accounts',
    {
      title: 'List accounts',
      description: `All of the user's accounts with their type, current balance and currency. ${AMOUNTS_NOTE}`,
      annotations: READ_ONLY,
    },
    () => call(() => api.get('accounts')),
  );

  server.registerTool(
    'list_categories',
    {
      title: 'List categories',
      description:
        "The user's transaction categories. A category with a parentId is a subcategory of that parent.",
      annotations: READ_ONLY,
    },
    () => call(() => api.get('categories')),
  );

  server.registerTool(
    'search_transactions',
    {
      title: 'Search transactions',
      description: `Find individual transactions, newest first, with optional text, account, category, date and amount filters. Returns one page and the total number of matches; use offset to page. ${AMOUNTS_NOTE}`,
      inputSchema: searchTransactionsInput,
      annotations: READ_ONLY,
    },
    (input) =>
      call(() => api.get('transactions', input as Record<string, QueryValue>)),
  );

  server.registerTool(
    'get_spending_summary',
    {
      title: 'Get spending summary',
      description:
        'Income and spending totals per currency over a date range, grouped by month, category or both. Spending is reported as a positive amount. Prefer this over paging through transactions to answer "how much" questions.',
      inputSchema: summaryInput,
      annotations: READ_ONLY,
    },
    (input) =>
      call(() => api.get('summary', input as Record<string, QueryValue>)),
  );

  server.registerTool(
    'list_budgets',
    {
      title: 'List budgets',
      description:
        "The user's budgets, their categories, and how much was spent in those categories in a month, in the budget's currency.",
      inputSchema: budgetsInput,
      annotations: READ_ONLY,
    },
    (input) =>
      call(() => api.get('budgets', input as Record<string, QueryValue>)),
  );

  server.registerTool(
    'list_properties',
    {
      title: 'List properties',
      description:
        "The user's real estate, sold properties included (those have a saleDate), with the current value, purchase and sale figures, gain, mortgage debt and equity. Amounts are decimal strings in the property's currency; a positive mortgageDebt is money still owed. mortgageDebt and equity are null when a linked mortgage is in another currency. The linked mortgages are also in list_accounts, so net worth is the account balances plus the current value of the unsold properties. Never add amounts in different currencies: give a separate total for each currency, unless you have a conversion rate.",
      annotations: READ_ONLY,
    },
    () => call(() => api.get('properties')),
  );

  server.registerTool(
    'list_saving_goals',
    {
      title: 'List saving goals',
      description: "The user's saving goals with target amounts and dates.",
      annotations: READ_ONLY,
    },
    () => call(() => api.get('saving-goals')),
  );

  server.registerTool(
    'list_regular_payments',
    {
      title: 'List regular payments',
      description: `The user's recurring payments and subscriptions with amount, cadence and category. ${AMOUNTS_NOTE}`,
      annotations: READ_ONLY,
    },
    () => call(() => api.get('regular-payments')),
  );
};

const REVOKED_MESSAGE =
  'Access to Guallet was revoked or has expired. Ask the user to reconnect this app to Guallet.';

const UNEXPECTED_MESSAGE =
  'Guallet could not complete the request. Try again later.';

/**
 * The message for the model. Invalid input, missing records and a revoked
 * access are actionable for it; anything else (including internal auth
 * failures) is not, and has no message here.
 */
const describeExpectedError = (error: unknown): string | undefined => {
  if (error instanceof GualletApiError) {
    if (error.status === 400 || error.status === 404) {
      return error.message;
    }
    // The API refuses a token whose consent was revoked.
    if (error.status === 401) {
      return REVOKED_MESSAGE;
    }
  }
  return undefined;
};

/** Leaves out the text of the API's answer, which can hold the user's data. */
const toReportableError = (error: unknown): unknown =>
  error instanceof GualletApiError
    ? new Error(`API request ${error.path} failed with status ${error.status}`)
    : error;
