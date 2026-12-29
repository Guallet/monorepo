import { Test, TestingModule } from '@nestjs/testing';
import { BudgetsService } from './budgets.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Budget } from './entities/budget.entity';
import { Transaction } from '../transactions/entities/transaction.entity';
import { Category } from '../categories/entities/category.entity';
import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { UpdateBudgetDto } from './dto/update-budget.dto';
import { And, LessThan, MoreThanOrEqual } from 'typeorm';

describe('BudgetsService', () => {
  let service: BudgetsService;

  const mockCategoryRepository = {
    countBy: vi.fn(),
  };
  // Budget writes run in a transaction that takes the user's category lock.
  const mockTransactionManager = {
    query: vi.fn(),
    withRepository: vi.fn(<T>(repository: T) => repository),
  };
  const mockBudgetRepository = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
    manager: {
      transaction: vi.fn((operation: (manager: unknown) => unknown) =>
        operation(mockTransactionManager),
      ),
    },
  };

  const mockTransactionRepository = {
    find: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BudgetsService,
        {
          provide: getRepositoryToken(Budget),
          useValue: mockBudgetRepository,
        },
        {
          provide: getRepositoryToken(Transaction),
          useValue: mockTransactionRepository,
        },
        {
          provide: getRepositoryToken(Category),
          useValue: mockCategoryRepository,
        },
      ],
    }).compile();

    service = module.get<BudgetsService>(BudgetsService);

    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllForUser', () => {
    it('should return all budgets for a user', async () => {
      const userId = 'user-123';
      const mockBudgets = [
        {
          id: 'budget-1',
          user_id: userId,
          name: 'Food Budget',
          amount: 500,
          currency: 'GBP',
          categories: [],
        },
        {
          id: 'budget-2',
          user_id: userId,
          name: 'Transport Budget',
          amount: 200,
          currency: 'GBP',
          categories: [],
        },
      ];

      mockBudgetRepository.find.mockResolvedValue(mockBudgets);

      const result = await service.findAllForUser(userId);

      expect(result).toEqual(mockBudgets);
      expect(mockBudgetRepository.find).toHaveBeenCalledWith({
        relations: { categories: true },
        where: { user_id: userId },
      });
    });

    it('should return empty array when user has no budgets', async () => {
      const userId = 'user-123';
      mockBudgetRepository.find.mockResolvedValue([]);

      const result = await service.findAllForUser(userId);

      expect(result).toEqual([]);
    });
  });

  describe('findOneForUser', () => {
    it('should return a specific budget for a user', async () => {
      const userId = 'user-123';
      const budgetId = 'budget-1';
      const mockBudget = {
        id: budgetId,
        user_id: userId,
        name: 'Food Budget',
        amount: 500,
        currency: 'GBP',
        categories: [],
      };

      mockBudgetRepository.findOne.mockResolvedValue(mockBudget);

      const result = await service.findOneForUser({ userId, id: budgetId });

      expect(result).toEqual(mockBudget);
      expect(mockBudgetRepository.findOne).toHaveBeenCalledWith({
        relations: { categories: true },
        where: { id: budgetId, user_id: userId },
      });
    });

    it('should throw NotFoundException when budget not found', async () => {
      const userId = 'user-123';
      const budgetId = 'non-existent';

      mockBudgetRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findOneForUser({ userId, id: budgetId }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getBudgetTransactions', () => {
    it('should return transactions for a budget', async () => {
      const userId = 'user-123';
      const budgetId = 'budget-1';
      const dateRange = { month: 5, year: 2024 };

      const mockBudget = {
        id: budgetId,
        user_id: userId,
        name: 'Food Budget',
        amount: 500,
        currency: 'GBP',
        categories: [{ id: 'cat-1' }, { id: 'cat-2' }],
      };

      const mockTransactions = [
        {
          id: 'tx-1',
          amount: -50,
          currency: 'GBP',
          description: 'Grocery',
          categoryId: 'cat-1',
        },
        {
          id: 'tx-2',
          amount: -30,
          currency: 'GBP',
          description: 'Restaurant',
          categoryId: 'cat-2',
        },
      ];

      mockBudgetRepository.findOne.mockResolvedValue(mockBudget);
      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getBudgetTransactions({
        userId,
        budgetId,
        dateRange,
      });

      expect(result).toEqual(mockTransactions);
      expect(mockBudgetRepository.findOne).toHaveBeenCalled();
      expect(mockTransactionRepository.find).toHaveBeenCalled();
    });

    it('should throw NotFoundException when budget not found', async () => {
      const userId = 'user-123';
      const budgetId = 'non-existent';
      const dateRange = { month: 5, year: 2024 };

      mockBudgetRepository.findOne.mockResolvedValue(null);

      await expect(
        service.getBudgetTransactions({ userId, budgetId, dateRange }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw InternalServerErrorException when budget has no categories', async () => {
      const userId = 'user-123';
      const budgetId = 'budget-1';
      const dateRange = { month: 5, year: 2024 };

      const mockBudget = {
        id: budgetId,
        user_id: userId,
        name: 'Food Budget',
        amount: 500,
        currency: 'GBP',
        categories: [],
      };

      mockBudgetRepository.findOne.mockResolvedValue(mockBudget);

      await expect(
        service.getBudgetTransactions({ userId, budgetId, dateRange }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('getMonthlySpending', () => {
    it('should calculate total spending for a budget', async () => {
      const userId = 'user-123';
      const budgetId = 'budget-1';
      const dateRange = { month: 5, year: 2024 };

      const mockBudget = {
        id: budgetId,
        user_id: userId,
        currency: 'GBP',
        categories: [{ id: 'cat-1' }],
      };

      const mockTransactions = [
        { id: 'tx-1', amount: -50, currency: 'GBP' },
        { id: 'tx-2', amount: -30, currency: 'GBP' },
        { id: 'tx-3', amount: -20, currency: 'GBP' },
      ];

      mockBudgetRepository.findOne.mockResolvedValue(mockBudget);
      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getMonthlySpending({
        userId,
        budgetId,
        dateRange,
      });

      expect(result).toBe(100);
    });

    it('counts only negative transaction amounts as spending', async () => {
      const userId = 'user-123';
      const budgetId = 'budget-1';
      const dateRange = { month: 5, year: 2024 };

      mockBudgetRepository.findOne.mockResolvedValue({
        id: budgetId,
        user_id: userId,
        currency: 'GBP',
        categories: [{ id: 'cat-1' }],
      });
      mockTransactionRepository.find.mockResolvedValue([
        { id: 'expense', amount: -50, currency: 'GBP' },
        { id: 'income', amount: 25, currency: 'GBP' },
        { id: 'zero', amount: 0, currency: 'GBP' },
      ]);

      const result = await service.getMonthlySpending({
        userId,
        budgetId,
        dateRange,
      });

      expect(result).toBe(50);
    });

    it('counts only transactions in the budget currency', async () => {
      mockBudgetRepository.findOne.mockResolvedValue({
        id: 'budget-1',
        user_id: 'user-123',
        currency: 'GBP',
        categories: [{ id: 'cat-1' }],
      });
      mockTransactionRepository.find.mockResolvedValue([
        { id: 'gbp', amount: -40, currency: 'GBP' },
        { id: 'eur', amount: -60, currency: 'EUR' },
      ]);

      const result = await service.getMonthlySpending({
        userId: 'user-123',
        budgetId: 'budget-1',
        dateRange: { month: 5, year: 2024 },
      });

      expect(result).toBe(40);
    });

    it('selects transactions by their own date in the UTC month', async () => {
      mockBudgetRepository.findOne.mockResolvedValue({
        id: 'budget-1',
        user_id: 'user-123',
        currency: 'GBP',
        categories: [{ id: 'cat-1' }],
      });
      mockTransactionRepository.find.mockResolvedValue([]);

      await service.getMonthlySpending({
        userId: 'user-123',
        budgetId: 'budget-1',
        dateRange: { month: 12, year: 2024 },
      });

      const [{ where }] = mockTransactionRepository.find.mock.calls[0] as [
        { where: Record<string, unknown> },
      ];
      expect(where).not.toHaveProperty('created_at');
      expect(where.date).toEqual(
        And(
          MoreThanOrEqual(new Date('2024-12-01T00:00:00Z')),
          LessThan(new Date('2025-01-01T00:00:00Z')),
        ),
      );
    });

    it('should return 0 when no transactions found', async () => {
      const userId = 'user-123';
      const budgetId = 'budget-1';
      const dateRange = { month: 5, year: 2024 };

      const mockBudget = {
        id: budgetId,
        user_id: userId,
        categories: [{ id: 'cat-1' }],
      };

      mockBudgetRepository.findOne.mockResolvedValue(mockBudget);
      mockTransactionRepository.find.mockResolvedValue([]);

      const result = await service.getMonthlySpending({
        userId,
        budgetId,
        dateRange,
      });

      expect(result).toBe(0);
    });

    it('uses one-based months when building the transaction date range', async () => {
      const userId = 'user-123';
      const budgetId = 'budget-1';
      const dateRange = { month: 1, year: 2024 };

      mockBudgetRepository.findOne.mockResolvedValue({
        id: budgetId,
        user_id: userId,
        categories: [{ id: 'cat-1' }],
      });
      mockTransactionRepository.find.mockResolvedValue([]);

      await service.getBudgetTransactions({
        userId,
        budgetId,
        dateRange,
      });

      const findOptions = mockTransactionRepository.find.mock.calls[0][0];
      expect(findOptions.where.date).toEqual(
        And(
          MoreThanOrEqual(new Date('2024-01-01T00:00:00Z')),
          LessThan(new Date('2024-02-01T00:00:00Z')),
        ),
      );
    });
  });

  describe('createBudgetForUser', () => {
    it('should create a new budget', async () => {
      const userId = 'user-123';
      const createBudgetDto: CreateBudgetDto = {
        name: 'Food Budget',
        amount: 500,
        currency: 'GBP',
        categories: ['cat-1', 'cat-2'],
      };

      const mockBudget = {
        id: 'budget-1',
        user_id: userId,
        name: createBudgetDto.name,
        amount: createBudgetDto.amount,
        currency: createBudgetDto.currency,
        categories: createBudgetDto.categories.map((id) => ({ id })),
      };

      mockCategoryRepository.countBy.mockResolvedValue(2);
      mockBudgetRepository.create.mockReturnValue(mockBudget);
      mockBudgetRepository.save.mockResolvedValue(mockBudget);

      const result = await service.createBudgetForUser({
        userId,
        createBudgetDto,
      });

      expect(result).toEqual(mockBudget);
      expect(mockBudgetRepository.create).toHaveBeenCalled();
      expect(mockBudgetRepository.save).toHaveBeenCalledWith(mockBudget);
    });

    it('rejects categories the user does not own while holding the lock', async () => {
      mockCategoryRepository.countBy.mockResolvedValue(1);

      await expect(
        service.createBudgetForUser({
          userId: 'user-123',
          createBudgetDto: {
            name: 'Food Budget',
            amount: 500,
            currency: 'GBP',
            categories: ['cat-1', 'other-users-cat'],
          },
        }),
      ).rejects.toThrow('Category not found');
      expect(mockTransactionManager.query).toHaveBeenCalledWith(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        ['categories:user-123'],
      );
      expect(mockBudgetRepository.save).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when categories are empty', async () => {
      const userId = 'user-123';
      const createBudgetDto: CreateBudgetDto = {
        name: 'Food Budget',
        amount: 500,
        currency: 'GBP',
        categories: [],
      };

      await expect(
        service.createBudgetForUser({ userId, createBudgetDto }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateBudgetForUser', () => {
    it('should update a budget', async () => {
      const userId = 'user-123';
      const budgetId = 'budget-1';
      const updateBudgetDto: UpdateBudgetDto = {
        name: 'Updated Food Budget',
        amount: 600,
      };

      const existingBudget = {
        id: budgetId,
        user_id: userId,
        name: 'Food Budget',
        amount: 500,
        currency: 'GBP',
        categories: [{ id: 'category-1' }],
      };

      const updatedBudget = {
        ...existingBudget,
        name: updateBudgetDto.name,
        amount: updateBudgetDto.amount,
      };

      mockBudgetRepository.findOne.mockResolvedValue(existingBudget);
      mockBudgetRepository.save.mockResolvedValue(updatedBudget);

      const result = await service.updateBudgetForUser({
        userId,
        budgetId,
        updateBudgetDto,
      });

      expect(result).toEqual(updatedBudget);
      expect(mockBudgetRepository.findOne).toHaveBeenCalledWith({
        relations: { categories: true },
        where: { id: budgetId, user_id: userId },
      });
      expect(mockBudgetRepository.save).toHaveBeenCalledWith(updatedBudget);
    });

    it('should throw NotFoundException when budget not found', async () => {
      const userId = 'user-123';
      const budgetId = 'non-existent';
      const updateBudgetDto: UpdateBudgetDto = {
        name: 'Updated Budget',
      };

      mockBudgetRepository.findOne.mockResolvedValue(null);

      await expect(
        service.updateBudgetForUser({ userId, budgetId, updateBudgetDto }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateBudgetForUser categories', () => {
    it('rejects a deleted category when replacing the categories', async () => {
      mockBudgetRepository.findOne.mockResolvedValue({
        id: 'budget-1',
        user_id: 'user-123',
      });
      mockCategoryRepository.countBy.mockResolvedValue(0);

      await expect(
        service.updateBudgetForUser({
          userId: 'user-123',
          budgetId: 'budget-1',
          updateBudgetDto: { categories: ['deleted-cat'] },
        }),
      ).rejects.toThrow('Category not found');
      expect(mockBudgetRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('deleteBudgetForUser', () => {
    it('should delete a budget', async () => {
      const userId = 'user-123';
      const budgetId = 'budget-1';

      const mockBudget = {
        id: budgetId,
        user_id: userId,
        name: 'Food Budget',
        amount: 500,
        currency: 'GBP',
        categories: [],
      };

      mockBudgetRepository.findOne.mockResolvedValue(mockBudget);
      mockBudgetRepository.remove.mockResolvedValue(mockBudget);

      const result = await service.deleteBudgetForUser({ userId, budgetId });

      expect(result).toEqual(mockBudget);
      expect(mockBudgetRepository.findOne).toHaveBeenCalledWith({
        relations: { categories: true },
        where: { id: budgetId, user_id: userId },
      });
      expect(mockBudgetRepository.remove).toHaveBeenCalledWith(mockBudget);
    });

    it('should throw NotFoundException when budget not found', async () => {
      const userId = 'user-123';
      const budgetId = 'non-existent';

      mockBudgetRepository.findOne.mockResolvedValue(null);

      await expect(
        service.deleteBudgetForUser({ userId, budgetId }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
