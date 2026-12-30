import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Account } from 'src/features/accounts/entities/account.entity';
import { BudgetsService } from 'src/features/budgets/budgets.service';
import { Budget } from 'src/features/budgets/entities/budget.entity';
import { Category } from 'src/features/categories/entities/category.entity';
import { PropertiesService } from 'src/features/properties/properties.service';
import { RegularPayment } from 'src/features/regular-payments/entities/regular-payment.entity';
import { SavingGoal } from 'src/features/saving-goals/entities/saving-goal.entity';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import { User } from 'src/features/users/entities/user.entity';
import { mcpTransactionsQuerySchema } from './dto/mcp-data.query';
import { escapeLikePattern, McpDataService } from './mcp-data.service';

const createQueryBuilder = (result: {
  many?: unknown[];
  count?: number;
  raw?: unknown[];
  rawOne?: unknown;
}) => {
  const builder: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const method of [
    'innerJoin',
    'innerJoinAndSelect',
    'leftJoinAndSelect',
    'select',
    'addSelect',
    'where',
    'andWhere',
    'groupBy',
    'addGroupBy',
    'orderBy',
    'addOrderBy',
    'take',
    'skip',
  ]) {
    builder[method] = vi.fn().mockReturnValue(builder);
  }
  builder.getManyAndCount = vi
    .fn()
    .mockResolvedValue([result.many ?? [], result.count ?? 0]);
  builder.getRawMany = vi.fn().mockResolvedValue(result.raw ?? []);
  builder.getRawOne = vi.fn().mockResolvedValue(result.rawOne);
  return builder;
};

describe('McpDataService', () => {
  let service: McpDataService;
  const repositories = {
    user: { findOne: vi.fn() },
    account: { find: vi.fn() },
    category: { find: vi.fn() },
    transaction: { createQueryBuilder: vi.fn() },
    budget: { find: vi.fn() },
    savingGoal: { find: vi.fn() },
    regularPayment: { find: vi.fn() },
  };
  const propertiesService = { findAllUserProperties: vi.fn() };
  const budgetsService = { getMonthlySpending: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        McpDataService,
        { provide: PropertiesService, useValue: propertiesService },
        { provide: BudgetsService, useValue: budgetsService },
        { provide: getRepositoryToken(User), useValue: repositories.user },
        {
          provide: getRepositoryToken(Account),
          useValue: repositories.account,
        },
        {
          provide: getRepositoryToken(Category),
          useValue: repositories.category,
        },
        {
          provide: getRepositoryToken(Transaction),
          useValue: repositories.transaction,
        },
        { provide: getRepositoryToken(Budget), useValue: repositories.budget },
        {
          provide: getRepositoryToken(SavingGoal),
          useValue: repositories.savingGoal,
        },
        {
          provide: getRepositoryToken(RegularPayment),
          useValue: repositories.regularPayment,
        },
      ],
    }).compile();

    service = module.get(McpDataService);
  });

  it('returns the profile of the requesting user only', async () => {
    repositories.user.findOne.mockResolvedValue({
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.com',
      default_currency: 'GBP',
    });

    await expect(service.getProfile('user-1')).resolves.toEqual({
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.com',
      defaultCurrency: 'GBP',
    });
    expect(repositories.user.findOne).toHaveBeenCalledWith({
      where: { id: 'user-1' },
    });
  });

  it('throws when the user does not exist', async () => {
    repositories.user.findOne.mockResolvedValue(null);

    await expect(service.getProfile('missing')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('scopes accounts by user and serialises balances as strings', async () => {
    repositories.account.find.mockResolvedValue([
      {
        id: 'a1',
        name: 'Current',
        type: 'current_account',
        balance: '120.50',
        currency: 'GBP',
        institution: { name: 'Bank' },
      },
    ]);

    await expect(service.getAccounts('user-1')).resolves.toEqual([
      {
        id: 'a1',
        name: 'Current',
        type: 'current_account',
        balance: '120.50',
        currency: 'GBP',
        institution: 'Bank',
      },
    ]);
    expect(repositories.account.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { user_id: 'user-1' } }),
    );
  });

  it('searches transactions within the user scope', async () => {
    const builder = createQueryBuilder({
      many: [
        {
          id: 't1',
          date: new Date('2026-03-04T10:00:00Z'),
          description: 'Coffee',
          notes: null,
          amount: '-3.20',
          currency: 'GBP',
          account: { id: 'a1', name: 'Current' },
          category: null,
        },
      ],
      count: 1,
    });
    repositories.transaction.createQueryBuilder.mockReturnValue(builder);

    const page = await service.searchTransactions(
      'user-1',
      mcpTransactionsQuerySchema.parse({
        search: '50%_off',
        endDate: '2026-03-31',
        limit: '10',
      }),
    );

    expect(page).toEqual({
      items: [
        {
          id: 't1',
          date: '2026-03-04',
          description: 'Coffee',
          notes: null,
          amount: '-3.20',
          currency: 'GBP',
          account: { id: 'a1', name: 'Current' },
          category: null,
        },
      ],
      total: 1,
      limit: 10,
      offset: 0,
    });
    expect(builder.where).toHaveBeenCalledWith('account.user_id = :userId', {
      userId: 'user-1',
    });
    expect(builder.andWhere).toHaveBeenCalledWith(
      'transaction.date < :endExclusive',
      { endExclusive: new Date('2026-04-01T00:00:00Z') },
    );
    expect(builder.take).toHaveBeenCalledWith(10);
  });

  it('groups the summary by month and category', async () => {
    const builder = createQueryBuilder({
      raw: [
        {
          currency: 'GBP',
          income: '0',
          spending: '42.10',
          transactionCount: '3',
          month: '2026-03',
          categoryId: 'c1',
        },
        {
          currency: 'GBP',
          income: '2000',
          spending: '0',
          transactionCount: '1',
          month: '2026-03',
          categoryId: null,
        },
      ],
    });
    repositories.transaction.createQueryBuilder.mockReturnValue(builder);
    repositories.category.find.mockResolvedValue([
      { id: 'c1', name: 'Groceries' },
    ]);

    const summary = await service.getSummary('user-1', {
      startDate: new Date('2026-03-01T00:00:00Z'),
      endDate: new Date('2026-03-31T00:00:00Z'),
      groupBy: 'month_category',
    });

    expect(summary.rows).toEqual([
      {
        month: '2026-03',
        category: { id: 'c1', name: 'Groceries' },
        currency: 'GBP',
        income: '0',
        spending: '42.10',
        transactionCount: 3,
      },
      {
        month: '2026-03',
        category: null,
        currency: 'GBP',
        income: '2000',
        spending: '0',
        transactionCount: 1,
      },
    ]);
    expect(builder.where).toHaveBeenCalledWith('account.user_id = :userId', {
      userId: 'user-1',
    });
  });

  it('reports budget spending from BudgetsService for the month', async () => {
    budgetsService.getMonthlySpending.mockResolvedValue(75.5);
    repositories.budget.find.mockResolvedValue([
      {
        id: 'b1',
        name: 'Food',
        amount: '300',
        currency: 'GBP',
        categories: [{ id: 'c1', name: 'Groceries' }],
      },
      {
        id: 'b2',
        name: 'Empty',
        amount: '10',
        currency: 'GBP',
        categories: [],
      },
    ]);

    const budgets = await service.getBudgets('user-1', { month: '2026-02' });

    expect(budgets.map(({ spent }) => spent)).toEqual(['75.5', '0']);
    expect(budgetsService.getMonthlySpending).toHaveBeenCalledTimes(1);
    expect(budgetsService.getMonthlySpending).toHaveBeenCalledWith({
      userId: 'user-1',
      budgetId: 'b1',
      dateRange: { year: 2026, month: 2 },
    });
    expect(repositories.budget.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { user_id: 'user-1' } }),
    );
  });

  it('escapes LIKE wildcards in search terms', () => {
    expect(escapeLikePattern('50%_off\\')).toBe('50\\%\\_off\\\\');
  });

  it('returns properties without their address and notes', async () => {
    propertiesService.findAllUserProperties.mockResolvedValue([
      {
        id: 'p1',
        name: 'Home',
        address: 'Secret street',
        notes: 'Secret note',
        purchase_date: '2020-01-01',
        purchase_price_amount: '200000.50',
        purchase_price_currency: 'GBP',
        purchase_costs_amount: null,
        purchase_costs_currency: null,
        sale_date: null,
        sale_price_amount: null,
        sale_price_currency: null,
        valuations: [],
        mortgages: [{ id: 'm1', balance: '-150000', currency: 'GBP' }],
      },
    ]);

    const result = await service.getProperties('user-1');

    expect(propertiesService.findAllUserProperties).toHaveBeenCalledWith(
      'user-1',
    );
    expect(result).toEqual([
      {
        id: 'p1',
        name: 'Home',
        currency: 'GBP',
        currentValue: '200000.5',
        valuedOn: '2020-01-01',
        purchaseDate: '2020-01-01',
        purchasePrice: '200000.50',
        purchaseCosts: null,
        saleDate: null,
        salePrice: null,
        gain: '0',
        mortgageDebt: '150000',
        equity: '50000.5',
        mortgageAccountIds: ['m1'],
      },
    ]);
  });

  it('returns no debt or equity for a mortgage in another currency', async () => {
    propertiesService.findAllUserProperties.mockResolvedValue([
      {
        id: 'p1',
        purchase_date: null,
        purchase_price_amount: '200000',
        purchase_price_currency: 'GBP',
        sale_date: null,
        valuations: [],
        mortgages: [{ id: 'm1', balance: '-150000', currency: 'EUR' }],
      },
    ]);

    await expect(service.getProperties('user-1')).resolves.toMatchObject([
      { mortgageDebt: null, equity: null, mortgageAccountIds: ['m1'] },
    ]);
  });
});
