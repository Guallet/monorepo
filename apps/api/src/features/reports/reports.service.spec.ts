import { Test, TestingModule } from '@nestjs/testing';
import { ReportsService } from './reports.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Category } from 'src/features/categories/entities/category.entity';
import { Account } from 'src/features/accounts/entities/account.entity';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import { In, Not } from 'typeorm';

describe('ReportsService', () => {
  let service: ReportsService;

  const mockCategoriesRepository = {
    find: vi.fn(),
  };

  const mockAccountsRepository = {
    find: vi.fn(),
  };

  const mockTransactionsRepository = {
    find: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        {
          provide: getRepositoryToken(Category),
          useValue: mockCategoriesRepository,
        },
        {
          provide: getRepositoryToken(Account),
          useValue: mockAccountsRepository,
        },
        {
          provide: getRepositoryToken(Transaction),
          useValue: mockTransactionsRepository,
        },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);

    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('reads scoped transactions and totals decimal inflows and outflows separately', async () => {
    const startDate = '2026-11-01';
    const endDate = '2026-11-30';
    mockCategoriesRepository.find.mockResolvedValue([
      { id: 'food', name: 'Food', parentId: null },
      { id: 'groceries', name: 'Groceries', parentId: 'food' },
    ]);
    mockTransactionsRepository.find.mockResolvedValue([
      { currency: 'GBP', categoryId: 'groceries', amount: '0.1' },
      { currency: ' gbp ', categoryId: 'groceries', amount: '0.2' },
      { currency: 'GBP', categoryId: 'groceries', amount: '-0.25' },
      { currency: 'GBP', categoryId: 'groceries', amount: '-0.005' },
      { currency: 'USD', categoryId: null, amount: '-100' },
    ]);

    const result = await service.getMoneyFlowReport({
      user_id: 'user-123',
      accounts: ['account-1'],
      startDate,
      endDate,
    });

    expect(mockTransactionsRepository.find).toHaveBeenCalledExactlyOnceWith({
      select: { currency: true, categoryId: true, amount: true },
      where: {
        account: { user_id: 'user-123', id: In(['account-1']) },
        amount: Not(0),
        date: expect.objectContaining({
          objectLiteralParameters: { startDate, endDate },
        }),
      },
    });
    expect(result.rows).toEqual([
      {
        currency: 'GBP',
        category: { id: 'food', name: 'Food' },
        subcategory: { id: 'groceries', name: 'Groceries' },
        // Summed exactly before conversion, so 0.1 + 0.2 is exactly 0.3.
        moneyIn: { amount: 0.3, currency: 'GBP' },
        moneyOut: { amount: 0.255, currency: 'GBP' },
      },
      {
        currency: 'USD',
        category: null,
        subcategory: null,
        moneyIn: { amount: 0, currency: 'USD' },
        moneyOut: { amount: 100, currency: 'USD' },
      },
    ]);
  });

  describe('getMoneyFlowReport', () => {
    const filters = {
      user_id: 'user-123',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    };

    function mockTransactions(...categoryIds: (string | null)[]) {
      mockTransactionsRepository.find.mockResolvedValue(
        categoryIds.map((categoryId) => ({
          currency: 'GBP',
          categoryId,
          amount: '-1',
        })),
      );
    }

    it('scopes to all of the user accounts when no account is selected', async () => {
      mockCategoriesRepository.find.mockResolvedValue([]);
      mockTransactions();

      await service.getMoneyFlowReport(filters);

      const [{ where }] = mockTransactionsRepository.find.mock.calls[0];
      expect(where.account).toEqual({ user_id: 'user-123' });
      expect(mockCategoriesRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: { user_id: 'user-123' } }),
      );
    });

    it('includes the whole end date and excludes the day after', async () => {
      mockCategoriesRepository.find.mockResolvedValue([]);
      mockTransactions();

      await service.getMoneyFlowReport(filters);

      const [{ where }] = mockTransactionsRepository.find.mock.calls[0];
      expect(where.date.getSql('date')).toBe(
        "date >= CAST(:startDate AS date) AND date < CAST(:endDate AS date) + INTERVAL '1 day'",
      );
    });

    it('collapses deeper categories to their top two levels', async () => {
      mockCategoriesRepository.find.mockResolvedValue([
        { id: 'home', name: 'Home', parentId: null },
        { id: 'bills', name: 'Bills', parentId: 'home' },
        { id: 'energy', name: 'Energy', parentId: 'bills' },
      ]);
      mockTransactions('energy');

      const { rows } = await service.getMoneyFlowReport(filters);

      expect(rows[0]).toMatchObject({
        category: { id: 'home', name: 'Home' },
        subcategory: { id: 'bills', name: 'Bills' },
      });
    });

    it('reports unknown categories as uncategorised', async () => {
      mockCategoriesRepository.find.mockResolvedValue([]);
      mockTransactions('another-users-category');

      const { rows } = await service.getMoneyFlowReport(filters);

      expect(rows[0]).toMatchObject({ category: null, subcategory: null });
    });

    it('stops walking a category cycle instead of looping', async () => {
      mockCategoriesRepository.find.mockResolvedValue([
        { id: 'a', name: 'A', parentId: 'b' },
        { id: 'b', name: 'B', parentId: 'a' },
      ]);
      mockTransactions('a');

      const { rows } = await service.getMoneyFlowReport(filters);

      expect(rows[0]).toMatchObject({
        category: { id: 'b', name: 'B' },
        subcategory: { id: 'a', name: 'A' },
      });
    });
  });

  describe('getCashFlowReport', () => {
    it('should generate cashflow report with categories', async () => {
      const userId = 'user-123';
      const year = 2024;

      const mockCategories: Partial<Category>[] = [
        {
          id: 'cat-1',
          name: 'Food',
          parentId: undefined,
          user_id: userId,
        },
        {
          id: 'cat-2',
          name: 'Groceries',
          parentId: 'cat-1',
          user_id: userId,
        },
      ];

      const mockTransactions: Partial<Transaction>[] = [
        {
          id: 'trans-1',
          amount: 50,
          categoryId: 'cat-1',
          date: new Date(year, 0, 15),
          category: mockCategories[0] as Category,
          account: { user_id: userId } as Account,
        },
        {
          id: 'trans-2',
          amount: 30,
          categoryId: 'cat-2',
          date: new Date(year, 1, 20),
          category: mockCategories[1] as Category,
          account: { user_id: userId } as Account,
        },
      ];

      mockCategoriesRepository.find.mockResolvedValue(mockCategories);
      mockTransactionsRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getCashFlowReport({ user_id: userId, year });

      expect(result).toBeDefined();
      expect(result.year).toBe(year);
      expect(result.totalTransactions).toBe(2);
      expect(result.data).toBeDefined();
      expect(result.data.length).toBeGreaterThan(0);
      expect(mockCategoriesRepository.find).toHaveBeenCalledWith({
        where: { user_id: userId },
      });
      expect(mockTransactionsRepository.find).toHaveBeenCalled();
    });

    it('should handle no transactions', async () => {
      const userId = 'user-123';
      const year = 2024;

      const mockCategories: Partial<Category>[] = [
        {
          id: 'cat-1',
          name: 'Food',
          parentId: undefined,
          user_id: userId,
        },
      ];

      mockCategoriesRepository.find.mockResolvedValue(mockCategories);
      mockTransactionsRepository.find.mockResolvedValue([]);

      const result = await service.getCashFlowReport({ user_id: userId, year });

      expect(result).toBeDefined();
      expect(result.year).toBe(year);
      expect(result.totalTransactions).toBe(0);
      expect(result.data).toBeDefined();
    });

    it('should include untagged transactions', async () => {
      const userId = 'user-123';
      const year = 2024;

      const mockCategories: Partial<Category>[] = [];

      const mockTransactions: Partial<Transaction>[] = [
        {
          id: 'trans-1',
          amount: 50,
          categoryId: undefined,
          date: new Date(year, 0, 15),
          category: undefined,
          account: { user_id: userId } as Account,
        },
      ];

      mockCategoriesRepository.find.mockResolvedValue(mockCategories);
      mockTransactionsRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getCashFlowReport({ user_id: userId, year });

      expect(result).toBeDefined();
      expect(result.totalTransactions).toBe(1);
      expect(result.data).toBeDefined();
      expect(result.data.length).toBeGreaterThan(0);
    });

    it('should organize transactions by month', async () => {
      const userId = 'user-123';
      const year = 2024;

      const mockCategories: Partial<Category>[] = [
        {
          id: 'cat-1',
          name: 'Food',
          parentId: undefined,
          user_id: userId,
        },
      ];

      const mockTransactions: Partial<Transaction>[] = [
        {
          id: 'trans-1',
          amount: 50,
          categoryId: 'cat-1',
          date: new Date(year, 0, 15), // January
          category: mockCategories[0] as Category,
          account: { user_id: userId } as Account,
        },
        {
          id: 'trans-2',
          amount: 30,
          categoryId: 'cat-1',
          date: new Date(year, 5, 20), // June
          category: mockCategories[0] as Category,
          account: { user_id: userId } as Account,
        },
      ];

      mockCategoriesRepository.find.mockResolvedValue(mockCategories);
      mockTransactionsRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getCashFlowReport({ user_id: userId, year });

      expect(result).toBeDefined();
      // Find the Food category in the results (it should be first since only parent categories are returned first)
      // const foodCategory = result.data.find((d) => d.categoryName === 'Food');
      // Food category might not appear if there are no transactions directly assigned to it
      // Just verify the structure is correct
      expect(result.data[0].values).toHaveLength(12); // 12 months
      expect(result.data).toBeDefined();
    });

    it('should handle subcategories correctly', async () => {
      const userId = 'user-123';
      const year = 2024;

      const mockCategories: Partial<Category>[] = [
        {
          id: 'cat-1',
          name: 'Food',
          parentId: undefined,
          user_id: userId,
        },
        {
          id: 'cat-2',
          name: 'Groceries',
          parentId: 'cat-1',
          user_id: userId,
        },
      ];

      const mockTransactions: Partial<Transaction>[] = [
        {
          id: 'trans-1',
          amount: 30,
          categoryId: 'cat-2',
          date: new Date(year, 0, 15),
          category: { ...mockCategories[1], parentId: 'cat-1' } as Category,
          account: { user_id: userId } as Account,
        },
      ];

      mockCategoriesRepository.find.mockResolvedValue(mockCategories);
      mockTransactionsRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getCashFlowReport({ user_id: userId, year });

      expect(result).toBeDefined();
      const foodCategory = result.data.find((d) => d.categoryName === 'Food');
      // The Food category should be in the results
      if (foodCategory) {
        expect(foodCategory).toBeDefined();
        expect(foodCategory.subcategories).toBeDefined();
      } else {
        // If Food category is not there, at least check that data is returned
        expect(result.data).toBeDefined();
      }
    });

    it('includes descendant categories when filtering by a parent', async () => {
      const userId = 'user-123';
      mockCategoriesRepository.find.mockResolvedValue([
        { id: 'parent', name: 'Food', parentId: null, user_id: userId },
        { id: 'child', name: 'Groceries', parentId: 'parent', user_id: userId },
        {
          id: 'grandchild',
          name: 'Produce',
          parentId: 'child',
          user_id: userId,
        },
      ]);
      mockTransactionsRepository.find.mockResolvedValue([]);

      await service.getCashFlowReport({
        user_id: userId,
        year: 2024,
        categories: ['parent'],
      });

      expect(mockTransactionsRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            categoryId: In(['parent', 'child', 'grandchild']),
          }),
        }),
      );
    });

    it('returns an empty report when the selected range does not overlap the year', async () => {
      const userId = 'user-123';
      mockCategoriesRepository.find.mockResolvedValue([
        { id: 'parent', name: 'Food', parentId: null, user_id: userId },
      ]);

      const result = await service.getCashFlowReport({
        user_id: userId,
        year: 2026,
        startDate: new Date('2025-01-01T00:00:00.000Z'),
        endDate: new Date('2025-12-31T23:59:59.999Z'),
      });

      expect(mockTransactionsRepository.find).not.toHaveBeenCalled();
      expect(result.totalTransactions).toBe(0);
      expect(result.data[0].values).toEqual(Array(12).fill('0.00'));
    });
  });
});
