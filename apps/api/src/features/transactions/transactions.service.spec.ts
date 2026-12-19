import { Test, TestingModule } from '@nestjs/testing';
import { TransactionsService } from './transactions.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Transaction } from './entities/transaction.entity';
import { Account } from '../accounts/entities/account.entity';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { In, IsNull } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { CategorizationRule } from '../rules/entities/categorization-rule.entity';

describe('TransactionsService', () => {
  let service: TransactionsService;

  const relatedRepository = {
    findBy: vi.fn().mockResolvedValue([]),
    findOneBy: vi.fn().mockResolvedValue({ id: 'category-1' }),
  };
  const mockTransactionRepository = {
    manager: { getRepository: vi.fn(() => relatedRepository) },
    create: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
    count: vi.fn(),
  };

  const mockAccountRepository = {
    findOne: vi.fn(),
  };

  const mockCategoryRepository = {
    find: vi.fn(),
    findOneBy: vi.fn().mockResolvedValue({ id: 'category-1' }),
  };

  const mockRulesRepository = {
    find: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransactionsService,
        {
          provide: getRepositoryToken(Transaction),
          useValue: mockTransactionRepository,
        },
        {
          provide: getRepositoryToken(Account),
          useValue: mockAccountRepository,
        },
        {
          provide: getRepositoryToken(Category),
          useValue: mockCategoryRepository,
        },
        {
          provide: getRepositoryToken(CategorizationRule),
          useValue: mockRulesRepository,
        },
      ],
    }).compile();

    service = module.get<TransactionsService>(TransactionsService);

    // Clear all mocks before each test
    vi.clearAllMocks();
    mockTransactionRepository.create.mockImplementation(
      (value: Partial<Transaction>) => value,
    );
    mockRulesRepository.find.mockResolvedValue([]);
    mockCategoryRepository.find.mockResolvedValue([]);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getUserTransactionsCount', () => {
    it('should return count of transactions', async () => {
      const args = {
        userId: 'user-123',
        filters: {
          accounts: ['account-1'],
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-12-31'),
        },
      };

      mockTransactionRepository.count.mockResolvedValue(10);

      const result = await service.getUserTransactionsCount(args);

      expect(result).toBe(10);
      expect(mockTransactionRepository.count).toHaveBeenCalled();
    });

    it('should throw BadRequestException for empty accounts array', async () => {
      const args = {
        userId: 'user-123',
        filters: {
          accounts: [],
        },
      };

      await expect(service.getUserTransactionsCount(args)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getUserTransactionsInbox', () => {
    it('should return uncategorized transactions with pagination', async () => {
      const mockTransactions: Partial<Transaction>[] = [
        {
          id: 'trans-1',
          amount: 50,
          categoryId: undefined,
        },
      ];

      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getUserTransactionsInbox({
        userId: 'user-123',
        page: 1,
        pageSize: 50,
      });

      expect(result).toBeDefined();
      expect(result.length).toBe(1);
      expect(mockTransactionRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 50,
          skip: 0,
        }),
      );
    });

    it('should calculate correct offset for pagination', async () => {
      mockTransactionRepository.find.mockResolvedValue([]);

      await service.getUserTransactionsInbox({
        userId: 'user-123',
        page: 2,
        pageSize: 20,
      });

      expect(mockTransactionRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20, // (2-1) * 20
          take: 20,
        }),
      );
    });

    it('should use default pagination values when not provided', async () => {
      mockTransactionRepository.find.mockResolvedValue([]);

      await service.getUserTransactionsInbox({
        userId: 'user-123',
      });

      expect(mockTransactionRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 50,
        }),
      );
    });

    it('should throw BadRequestException for negative offset', async () => {
      await expect(
        service.getUserTransactionsInbox({
          userId: 'user-123',
          page: 0,
          pageSize: 50,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getUserTransactionsInbox category suggestions', () => {
    const tesco = {
      id: 'trans-1',
      accountId: 'account-1',
      description: 'TESCO STORES 1234',
      amount: -20,
      categoryId: null,
    };
    const rent = {
      id: 'trans-2',
      accountId: 'account-1',
      description: 'Rent payment',
      amount: -900,
      categoryId: null,
    };
    const groceriesRule = {
      id: 'rule-1',
      userId: 'user-123',
      name: 'Groceries',
      description: '',
      resultCategoryId: 'cat-groceries',
      order: 0,
      isActive: true,
      conditionLogic: 'and',
      conditions: [
        {
          id: 'cond-1',
          field: 'description',
          operator: 'contains',
          value: 'tesco',
          order: 0,
        },
      ],
    };

    it('suggests the category of the first matching rule', async () => {
      mockTransactionRepository.find.mockResolvedValue([tesco, rent]);
      mockRulesRepository.find.mockResolvedValue([groceriesRule]);
      mockCategoryRepository.find.mockResolvedValue([{ id: 'cat-groceries' }]);

      const result = await service.getUserTransactionsInbox({
        userId: 'user-123',
      });

      expect(result[0]).toMatchObject({
        id: 'trans-1',
        processed_category_id: 'cat-groceries',
        rule_id: 'rule-1',
      });
      expect(result[1]).toMatchObject({
        id: 'trans-2',
        processed_category_id: undefined,
        rule_id: undefined,
      });
      expect(mockRulesRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-123', isActive: true },
          relations: { conditions: true },
        }),
      );
      expect(mockCategoryRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: In(['cat-groceries']), user_id: 'user-123' },
        }),
      );
    });

    it('attaches a pending provider suggestion only when no rule matches', async () => {
      mockTransactionRepository.find.mockResolvedValue([tesco, rent]);
      mockRulesRepository.find.mockResolvedValue([groceriesRule]);
      mockCategoryRepository.find.mockResolvedValue([{ id: 'cat-groceries' }]);
      relatedRepository.findBy.mockResolvedValueOnce([
        {
          id: 'suggestion-1',
          transaction_id: 'trans-1',
          source: 'decision_api',
          suggested_category_id: 'cat-shopping',
          confidence: 0.9,
          rule_id: null,
        },
        {
          id: 'suggestion-2',
          transaction_id: 'trans-2',
          source: 'decision_api',
          suggested_category_id: 'cat-housing',
          confidence: 0.82,
          rule_id: null,
        },
      ]);

      const [ruleMatched, providerOnly] =
        await service.getUserTransactionsInbox({ userId: 'user-123' });

      expect(ruleMatched.processed_category_id).toBe('cat-groceries');
      expect(ruleMatched.suggestion).toBeUndefined();
      expect(providerOnly.processed_category_id).toBeUndefined();
      expect(providerOnly.suggestion).toEqual({
        id: 'suggestion-2',
        source: 'decision_api',
        categoryId: 'cat-housing',
        confidence: 0.82,
        ruleId: null,
      });
      expect(relatedRepository.findBy).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user-123',
          source: 'decision_api',
          status: 'pending',
        }),
      );
    });

    it('drops suggestions for categories the user no longer owns', async () => {
      mockTransactionRepository.find.mockResolvedValue([tesco]);
      mockRulesRepository.find.mockResolvedValue([groceriesRule]);
      mockCategoryRepository.find.mockResolvedValue([]);

      const [item] = await service.getUserTransactionsInbox({
        userId: 'user-123',
      });

      expect(item.processed_category_id).toBeUndefined();
      expect(item.rule_id).toBeUndefined();
    });

    it('falls through to the next rule when a higher rule targets a deleted category', async () => {
      const outgoingRule = {
        ...groceriesRule,
        id: 'rule-2',
        name: 'Outgoing',
        resultCategoryId: 'cat-outgoing',
        order: 1,
        conditions: [
          {
            id: 'cond-2',
            field: 'amount',
            operator: 'less_than',
            value: '0',
            order: 0,
          },
        ],
      };
      mockTransactionRepository.find.mockResolvedValue([tesco]);
      mockRulesRepository.find.mockResolvedValue([groceriesRule, outgoingRule]);
      mockCategoryRepository.find.mockResolvedValue([{ id: 'cat-outgoing' }]);

      const [item] = await service.getUserTransactionsInbox({
        userId: 'user-123',
      });

      expect(item).toMatchObject({
        processed_category_id: 'cat-outgoing',
        rule_id: 'rule-2',
      });
    });

    it('skips a malformed stored rule instead of failing the inbox', async () => {
      const brokenRule = {
        ...groceriesRule,
        id: 'rule-broken',
        conditions: [
          {
            id: 'cond-x',
            field: 'amount',
            operator: 'contains',
            value: 'tesco',
            order: 0,
          },
        ],
      };
      const fallbackRule = { ...groceriesRule, id: 'rule-ok', order: 1 };
      mockTransactionRepository.find.mockResolvedValue([tesco, rent]);
      mockRulesRepository.find.mockResolvedValue([brokenRule, fallbackRule]);
      mockCategoryRepository.find.mockResolvedValue([{ id: 'cat-groceries' }]);

      const result = await service.getUserTransactionsInbox({
        userId: 'user-123',
      });

      expect(result[0]).toMatchObject({
        processed_category_id: 'cat-groceries',
        rule_id: 'rule-ok',
      });
      expect(result[1].processed_category_id).toBeUndefined();
    });

    it('skips rule and category lookups for an empty page', async () => {
      mockTransactionRepository.find.mockResolvedValue([]);

      await service.getUserTransactionsInbox({ userId: 'user-123' });

      expect(mockRulesRepository.find).not.toHaveBeenCalled();
      expect(mockCategoryRepository.find).not.toHaveBeenCalled();
    });
  });

  describe('getUserTransactionsInboxCount', () => {
    it('should return count of inbox transactions', async () => {
      mockTransactionRepository.count.mockResolvedValue(5);

      const result = await service.getUserTransactionsInboxCount({
        userId: 'user-123',
      });

      expect(result).toBe(5);
      expect(mockTransactionRepository.count).toHaveBeenCalledWith({
        where: {
          account: { user_id: 'user-123' },
          category: {
            id: IsNull(),
          },
        },
      });
    });
  });

  describe('getUserTransactions', () => {
    it('should return paginated transactions', async () => {
      const args = {
        userId: 'user-123',
        page: 1,
        pageSize: 50,
        accounts: ['account-1'],
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-12-31'),
      };

      const mockTransactions: Partial<Transaction>[] = [
        {
          id: 'trans-1',
          amount: 100,
        },
      ];

      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getUserTransactions(args);

      expect(result).toEqual(mockTransactions);
      expect(mockTransactionRepository.find).toHaveBeenCalled();
    });

    it('should throw BadRequestException for empty accounts array', async () => {
      const args = {
        userId: 'user-123',
        page: 1,
        pageSize: 50,
        accounts: [],
      };

      await expect(service.getUserTransactions(args)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for negative offset', async () => {
      const args = {
        userId: 'user-123',
        page: 0,
        pageSize: 50,
      };

      await expect(service.getUserTransactions(args)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should calculate correct offset for pagination', async () => {
      const args = {
        userId: 'user-123',
        page: 2,
        pageSize: 20,
      };

      mockTransactionRepository.find.mockResolvedValue([]);

      await service.getUserTransactions(args);

      expect(mockTransactionRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20, // (2-1) * 20
          take: 20,
        }),
      );
    });
  });

  describe('create', () => {
    it('should create a new transaction', async () => {
      const createData = {
        userId: 'user-123',
        dto: {
          accountId: 'account-1',
          description: 'Test transaction',
          amount: 100,
          currency: 'GBP',
          date: new Date('2024-01-15').toISOString(),
          categoryId: 'category-1',
          notes: 'Test notes',
        },
      };

      const mockAccount = {
        id: 'account-1',
        currency: 'GBP',
      };

      const mockTransaction: Partial<Transaction> = {
        id: 'trans-1',
        ...createData.dto,
        date: new Date(createData.dto.date),
      };

      mockAccountRepository.findOne.mockResolvedValue(mockAccount);
      mockTransactionRepository.save.mockResolvedValue(mockTransaction);

      const result = await service.create(createData);

      expect(result).toEqual(mockTransaction);
      expect(mockAccountRepository.findOne).toHaveBeenCalledWith({
        where: { id: createData.dto.accountId, user_id: createData.userId },
      });
      expect(mockTransactionRepository.save).toHaveBeenCalled();
    });

    it('should use account currency if not provided in dto', async () => {
      const createData = {
        userId: 'user-123',
        dto: {
          accountId: 'account-1',
          description: 'Test transaction',
          amount: 100,
          currency: undefined,
          date: new Date('2024-01-15').toISOString(),
          categoryId: 'category-1',
          notes: undefined,
        },
      };

      const mockAccount = {
        id: 'account-1',
        currency: 'EUR',
      };

      mockAccountRepository.findOne.mockResolvedValue(mockAccount);
      mockTransactionRepository.save.mockResolvedValue({});

      await service.create(createData);

      expect(mockTransactionRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          currency: 'EUR',
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a transaction by id', async () => {
      const transactionId = 'trans-1';
      const mockTransaction: Partial<Transaction> = {
        id: transactionId,
        amount: 100,
      };

      mockTransactionRepository.findOne.mockResolvedValue(mockTransaction);

      const result = await service.findOne(transactionId);

      expect(result).toEqual(mockTransaction);
      expect(mockTransactionRepository.findOne).toHaveBeenCalledWith({
        relations: { account: true, category: true },
        where: { id: transactionId },
      });
    });

    it('should throw NotFoundException when transaction not found', async () => {
      const transactionId = 'non-existent';

      mockTransactionRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(transactionId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateUserTransaction', () => {
    it('should update a transaction', async () => {
      const updateData = {
        user_id: 'user-123',
        transaction_id: 'trans-1',
        dto: {
          amount: 150,
          description: 'Updated transaction',
        },
      };

      const existingTransaction: Partial<Transaction> = {
        id: updateData.transaction_id,
        amount: 100,
        description: 'Old transaction',
        currency: 'GBP',
      };

      const updatedTransaction: Partial<Transaction> = {
        ...existingTransaction,
        ...updateData.dto,
      };

      mockTransactionRepository.findOne.mockResolvedValue(existingTransaction);
      mockTransactionRepository.save.mockResolvedValue(updatedTransaction);

      const result = await service.updateUserTransaction(updateData);

      expect(result).toEqual(updatedTransaction);
      expect(mockTransactionRepository.save).toHaveBeenCalled();
    });

    it('should validate and persist an account change', async () => {
      const updateData = {
        user_id: 'user-123',
        transaction_id: 'trans-1',
        dto: {
          accountId: 'account-2',
        },
      };
      const existingTransaction: Partial<Transaction> = {
        id: updateData.transaction_id,
        accountId: 'account-1',
        amount: 100,
      };
      const updatedTransaction = {
        ...existingTransaction,
        accountId: 'account-2',
      };

      mockTransactionRepository.findOne.mockResolvedValue(existingTransaction);
      mockAccountRepository.findOne.mockResolvedValue({
        id: 'account-2',
      });
      mockTransactionRepository.save.mockResolvedValue(updatedTransaction);

      const result = await service.updateUserTransaction(updateData);

      expect(mockAccountRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'account-2', user_id: 'user-123' },
      });
      expect(mockTransactionRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ accountId: 'account-2' }),
      );
      expect(result).toEqual(updatedTransaction);
    });

    it('should throw NotFoundException when transaction not found', async () => {
      const updateData = {
        user_id: 'user-123',
        transaction_id: 'non-existent',
        dto: {
          amount: 150,
        },
      };

      mockTransactionRepository.findOne.mockResolvedValue(null);

      await expect(service.updateUserTransaction(updateData)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getAccountTransactions', () => {
    it('should return transactions for an account', async () => {
      const args = {
        accountId: 'account-1',
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-12-31'),
      };

      const mockTransactions: Partial<Transaction>[] = [
        {
          id: 'trans-1',
          accountId: args.accountId,
        },
      ];

      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getAccountTransactions(args);

      expect(result).toEqual(mockTransactions);
      expect(mockTransactionRepository.find).toHaveBeenCalled();
    });
  });

  describe('deleteUserTransaction', () => {
    it('should delete a transaction', async () => {
      const deleteData = {
        user_id: 'user-123',
        transaction_id: 'trans-1',
      };

      const mockTransaction: Partial<Transaction> = {
        id: deleteData.transaction_id,
        amount: 100,
      };

      mockTransactionRepository.findOne.mockResolvedValue(mockTransaction);
      mockTransactionRepository.remove.mockResolvedValue(mockTransaction);

      const result = await service.deleteUserTransaction(deleteData);

      expect(result).toEqual(mockTransaction);
      expect(mockTransactionRepository.remove).toHaveBeenCalledWith(
        mockTransaction,
      );
    });

    it('should throw NotFoundException when transaction not found', async () => {
      const deleteData = {
        user_id: 'user-123',
        transaction_id: 'non-existent',
      };

      mockTransactionRepository.findOne.mockResolvedValue(null);

      await expect(service.deleteUserTransaction(deleteData)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getAllUserTransactionsForExport', () => {
    const mockUserId = 'user-123';
    const mockTransactions: Partial<Transaction>[] = [
      {
        id: 'trans-1',
        accountId: 'account-1',
        amount: 100,
        date: new Date('2024-01-15'),
      },
      {
        id: 'trans-2',
        accountId: 'account-2',
        amount: 200,
        date: new Date('2024-02-15'),
      },
    ];

    it('should fetch all transactions without filters', async () => {
      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getAllUserTransactionsForExport({
        userId: mockUserId,
      });

      expect(result).toEqual(mockTransactions);
      expect(mockTransactionRepository.find).toHaveBeenCalledWith({
        relations: {
          account: true,
          category: true,
        },
        where: {
          account: { user_id: mockUserId },
        },
        order: {
          date: 'DESC',
        },
      });
    });

    it('should filter by accounts when provided', async () => {
      const accounts = ['account-1', 'account-2'];
      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getAllUserTransactionsForExport({
        userId: mockUserId,
        accounts,
      });

      expect(result).toEqual(mockTransactions);
      const callArg = mockTransactionRepository.find.mock.calls[0][0];
      expect(callArg.where.accountId).toBeDefined();
      expect(callArg.where.accountId._type).toBe('in');
      expect(callArg.where.accountId._value).toEqual(accounts);
    });

    it('should ignore empty accounts array', async () => {
      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      await service.getAllUserTransactionsForExport({
        userId: mockUserId,
        accounts: [],
      });

      const callArg = mockTransactionRepository.find.mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('accountId');
    });

    it('should filter by date range when both dates provided', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31');
      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getAllUserTransactionsForExport({
        userId: mockUserId,
        startDate,
        endDate,
      });

      expect(result).toEqual(mockTransactions);
      const callArg = mockTransactionRepository.find.mock.calls[0][0];
      expect(callArg.where.date).toBeDefined();
      expect(callArg.where.date._type).toBe('between');
      expect(callArg.where.date._value).toEqual([startDate, endDate]);
    });

    it('should apply an inclusive lower bound when only startDate is provided', async () => {
      const startDate = new Date('2024-01-01');
      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      await service.getAllUserTransactionsForExport({
        userId: mockUserId,
        startDate,
      });

      const callArg = mockTransactionRepository.find.mock.calls[0][0];
      expect(callArg.where.date._type).toBe('moreThanOrEqual');
      expect(callArg.where.date._value).toBe(startDate);
    });

    it('should apply an inclusive upper bound when only endDate is provided', async () => {
      const endDate = new Date('2024-12-31');
      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      await service.getAllUserTransactionsForExport({
        userId: mockUserId,
        endDate,
      });

      const callArg = mockTransactionRepository.find.mock.calls[0][0];
      expect(callArg.where.date._type).toBe('lessThanOrEqual');
      expect(callArg.where.date._value).toBe(endDate);
    });

    it('should combine multiple filters correctly', async () => {
      const accounts = ['account-1'];
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31');
      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      const result = await service.getAllUserTransactionsForExport({
        userId: mockUserId,
        accounts,
        startDate,
        endDate,
      });

      expect(result).toEqual(mockTransactions);
      const callArg = mockTransactionRepository.find.mock.calls[0][0];
      expect(callArg.where.account).toEqual({ user_id: mockUserId });
      expect(callArg.where.accountId).toBeDefined();
      expect(callArg.where.accountId._type).toBe('in');
      expect(callArg.where.accountId._value).toEqual(accounts);
      expect(callArg.where.date).toBeDefined();
      expect(callArg.where.date._type).toBe('between');
    });

    it('should order results by date DESC', async () => {
      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      await service.getAllUserTransactionsForExport({
        userId: mockUserId,
      });

      expect(mockTransactionRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          order: {
            date: 'DESC',
          },
        }),
      );
    });

    it('should include account and category relations', async () => {
      mockTransactionRepository.find.mockResolvedValue(mockTransactions);

      await service.getAllUserTransactionsForExport({
        userId: mockUserId,
      });

      expect(mockTransactionRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          relations: {
            account: true,
            category: true,
          },
        }),
      );
    });

    it('should return empty array when no transactions found', async () => {
      mockTransactionRepository.find.mockResolvedValue([]);

      const result = await service.getAllUserTransactionsForExport({
        userId: mockUserId,
      });

      expect(result).toEqual([]);
    });
  });
});
