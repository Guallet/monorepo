import {
  MCP_MAX_TRANSACTIONS_LIMIT,
  mcpBudgetsQuerySchema,
  mcpSummaryQuerySchema,
  mcpTransactionsQuerySchema,
} from './mcp-data.query';

const ACCOUNT_ID = '3b241101-e2bb-4255-8caf-4136c566a962';

describe('MCP data query schemas', () => {
  it('parses transaction filters with defaults', () => {
    const query = mcpTransactionsQuerySchema.parse({
      search: ' coffee ',
      accountIds: `${ACCOUNT_ID}, `,
      startDate: '2026-01-01',
      minAmount: '-50',
    });

    expect(query).toEqual({
      search: 'coffee',
      accountIds: [ACCOUNT_ID],
      startDate: new Date('2026-01-01T00:00:00Z'),
      minAmount: -50,
      limit: 50,
      offset: 0,
    });
  });

  it.each([
    { limit: String(MCP_MAX_TRANSACTIONS_LIMIT + 1) },
    { accountIds: 'not-a-uuid' },
    { startDate: '2026-02-01', endDate: '2026-01-01' },
    { minAmount: '10', maxAmount: '5' },
    { startDate: '01/02/2026' },
  ])('rejects invalid transaction filters %#', (input) => {
    expect(mcpTransactionsQuerySchema.safeParse(input).success).toBe(false);
  });

  it('requires a bounded summary period', () => {
    expect(
      mcpSummaryQuerySchema.parse({
        startDate: '2026-01-01',
        endDate: '2026-03-31',
      }).groupBy,
    ).toBe('month');
    expect(
      mcpSummaryQuerySchema.safeParse({
        startDate: '2020-01-01',
        endDate: '2026-01-01',
      }).success,
    ).toBe(false);
    expect(
      mcpSummaryQuerySchema.safeParse({ startDate: '2026-01-01' }).success,
    ).toBe(false);
  });

  it('validates the budget month', () => {
    expect(mcpBudgetsQuerySchema.safeParse({ month: '2026-04' }).success).toBe(
      true,
    );
    expect(mcpBudgetsQuerySchema.safeParse({ month: '2026-13' }).success).toBe(
      false,
    );
  });
});
