/* oxlint-disable typescript/no-unsafe-argument */
/* oxlint-disable typescript/no-explicit-any */
import { Test, TestingModule } from '@nestjs/testing';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { UserPrincipal } from 'src/auth/user-principal';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Transaction } from './entities/transaction.entity';

describe('TransactionsController', () => {
  let controller: TransactionsController;

  const mockTransactionsService = {
    getUserTransactions: vi.fn(),
    getUserTransactionsCount: vi.fn(),
    getUserTransactionsTotals: vi.fn(),
    getUserTransactionsInbox: vi.fn(),
    getUserTransactionsInboxCount: vi.fn(),
    create: vi.fn(),
    findOne: vi.fn(),
    updateUserTransaction: vi.fn(),
    deleteUserTransaction: vi.fn(),
  };

  const mockUser: UserPrincipal = new UserPrincipal(
    'user-123',
    'test@example.com',
    [],
  );

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransactionsController],
      providers: [
        {
          provide: TransactionsService,
          useValue: mockTransactionsService,
        },
      ],
    }).compile();

    controller = module.get<TransactionsController>(TransactionsController);

    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getTransactions', () => {
    it('should return transactions with pagination', async () => {
      const mockTransactions: Partial<Transaction>[] = [
        {
          id: 'trans-1',
          amount: 100,
          description: 'Test transaction',
        },
      ];

      const query = {
        page: 1,
        pageSize: 50,
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-12-31'),
        accounts: undefined,
      };

      mockTransactionsService.getUserTransactions.mockResolvedValue(
        mockTransactions,
      );
      mockTransactionsService.getUserTransactionsCount.mockResolvedValue(1);

      const result = await controller.getTransactions(mockUser, query);

      expect(result).toBeDefined();
      expect(result.transactions).toBeDefined();
      expect(mockTransactionsService.getUserTransactions).toHaveBeenCalled();
      expect(
        mockTransactionsService.getUserTransactionsCount,
      ).toHaveBeenCalled();
    });

    it('should forward category filters to list and count queries', async () => {
      const query = {
        page: 1,
        pageSize: 50,
        categories: ['category-1'],
      };

      mockTransactionsService.getUserTransactions.mockResolvedValue([]);
      mockTransactionsService.getUserTransactionsCount.mockResolvedValue(0);

      await controller.getTransactions(mockUser, query);

      expect(mockTransactionsService.getUserTransactions).toHaveBeenCalledWith(
        expect.objectContaining({ categories: ['category-1'] }),
      );
      expect(
        mockTransactionsService.getUserTransactionsCount,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          filters: expect.objectContaining({ categories: ['category-1'] }),
        }),
      );
    });

    it('should return totals for every matching transaction', async () => {
      const totals = [{ currency: 'GBP', income: 1200.5, spending: 300.25 }];
      mockTransactionsService.getUserTransactions.mockResolvedValue([]);
      mockTransactionsService.getUserTransactionsCount.mockResolvedValue(0);
      mockTransactionsService.getUserTransactionsTotals.mockResolvedValue(
        totals,
      );

      const result = await controller.getTransactions(mockUser, {
        page: 1,
        pageSize: 1,
        accounts: ['account-1'],
        includeTotals: true,
      });

      expect(result.meta.totals).toEqual(totals);
      expect(
        mockTransactionsService.getUserTransactionsTotals,
      ).toHaveBeenCalledWith({
        userId: mockUser.id,
        filters: expect.objectContaining({ accounts: ['account-1'] }),
      });
    });

    it('should not compute totals unless they are requested', async () => {
      mockTransactionsService.getUserTransactions.mockResolvedValue([]);
      mockTransactionsService.getUserTransactionsCount.mockResolvedValue(0);

      const result = await controller.getTransactions(mockUser, {
        page: 1,
        pageSize: 50,
      });

      expect(result.meta.totals).toBeUndefined();
      expect(
        mockTransactionsService.getUserTransactionsTotals,
      ).not.toHaveBeenCalled();
    });

    it('should read the date range as whole UTC days in any server timezone', async () => {
      const originalTimezone = process.env.TZ;
      process.env.TZ = 'America/New_York';
      try {
        mockTransactionsService.getUserTransactions.mockResolvedValue([]);
        mockTransactionsService.getUserTransactionsCount.mockResolvedValue(0);
        mockTransactionsService.getUserTransactionsTotals.mockResolvedValue([]);

        await controller.getTransactions(mockUser, {
          page: 1,
          pageSize: 50,
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-01-31T01:00:00.000Z'),
        });

        const { startDate, endDate } =
          mockTransactionsService.getUserTransactions.mock.calls[0][0];
        expect(startDate.toISOString()).toBe('2024-01-01T00:00:00.000Z');
        expect(endDate.toISOString()).toBe('2024-01-31T23:59:59.999Z');
      } finally {
        if (originalTimezone === undefined) delete process.env.TZ;
        else process.env.TZ = originalTimezone;
      }
    });

    it('should throw BadRequestException for invalid query', async () => {
      await expect(
        controller.getTransactions(mockUser, null as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for non-integer page', async () => {
      const query = {
        page: 1.5,
        pageSize: 50,
        startDate: undefined,
        endDate: undefined,
        accounts: undefined,
      };

      await expect(controller.getTransactions(mockUser, query)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for empty accounts array with empty strings', async () => {
      const query = {
        page: 1,
        pageSize: 50,
        startDate: undefined,
        endDate: undefined,
        accounts: ['', ''],
      };

      await expect(controller.getTransactions(mockUser, query)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getUserTransactionInbox', () => {
    it('should return paginated inbox transactions', async () => {
      const mockInboxTransactions = [
        {
          id: 'trans-1',
          amount: 50,
          description: 'Untagged transaction',
        },
      ];

      mockTransactionsService.getUserTransactionsInbox.mockResolvedValue(
        mockInboxTransactions,
      );
      mockTransactionsService.getUserTransactionsInboxCount.mockResolvedValue(
        10,
      );

      const result = await controller.getUserTransactionInbox(mockUser, 1, 50);

      expect(result).toBeDefined();
      expect(result.meta).toBeDefined();
      expect(result.meta.total).toBe(10);
      expect(result.meta.page).toBe(1);
      expect(result.meta.pageSize).toBe(50);
      expect(result.transactions.length).toBe(1);
      expect(
        mockTransactionsService.getUserTransactionsInbox,
      ).toHaveBeenCalledWith({
        userId: mockUser.id,
        page: 1,
        pageSize: 50,
      });
      expect(
        mockTransactionsService.getUserTransactionsInboxCount,
      ).toHaveBeenCalledWith({
        userId: mockUser.id,
      });
    });

    it('should use default pagination values when not provided', async () => {
      mockTransactionsService.getUserTransactionsInbox.mockResolvedValue([]);
      mockTransactionsService.getUserTransactionsInboxCount.mockResolvedValue(
        0,
      );

      const result = await controller.getUserTransactionInbox(mockUser);

      expect(result).toBeDefined();
      expect(result.meta.page).toBe(1);
      expect(result.meta.pageSize).toBe(50);
    });

    it('should throw BadRequestException for non-integer page', async () => {
      await expect(
        controller.getUserTransactionInbox(mockUser, 1.5 as any, 50),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for zero page', async () => {
      await expect(
        controller.getUserTransactionInbox(mockUser, 0, 50),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for negative page', async () => {
      await expect(
        controller.getUserTransactionInbox(mockUser, -1, 50),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for zero pageSize', async () => {
      await expect(
        controller.getUserTransactionInbox(mockUser, 1, 0),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for negative pageSize', async () => {
      await expect(
        controller.getUserTransactionInbox(mockUser, 1, -10),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('create', () => {
    it('should create a new transaction', async () => {
      const createDto = {
        accountId: 'account-1',
        description: 'New transaction',
        amount: 100,
        currency: 'GBP',
        date: new Date('2024-01-15').toISOString(),
        categoryId: 'category-1',
        notes: 'Test notes',
      };

      const mockTransaction: Partial<Transaction> = {
        id: 'trans-1',
        ...createDto,
        date: new Date(createDto.date),
      };

      mockTransactionsService.create.mockResolvedValue(mockTransaction);

      const result = await controller.create(mockUser, createDto);

      expect(result).toBeDefined();
      expect(mockTransactionsService.create).toHaveBeenCalledWith({
        userId: mockUser.id,
        dto: createDto,
      });
    });
  });

  describe('findOne', () => {
    it('should return a specific transaction', async () => {
      const transactionId = 'trans-1';
      const mockTransaction: Partial<Transaction> = {
        id: transactionId,
        amount: 100,
        description: 'Test transaction',
        account: { user_id: mockUser.id } as any,
      };

      mockTransactionsService.findOne.mockResolvedValue(mockTransaction);

      const result = await controller.findOne(mockUser, transactionId);

      expect(result).toBeDefined();
      expect(mockTransactionsService.findOne).toHaveBeenCalledWith(
        transactionId,
      );
    });

    it('should throw NotFoundException if user does not own transaction', async () => {
      const transactionId = 'trans-1';
      const mockTransaction: Partial<Transaction> = {
        id: transactionId,
        account: { user_id: 'other-user' } as any,
      };

      mockTransactionsService.findOne.mockResolvedValue(mockTransaction);

      await expect(controller.findOne(mockUser, transactionId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update (async)', () => {
    it('should update a transaction', async () => {
      const transactionId = 'trans-1';
      const updateDto = {
        amount: 150,
        description: 'Updated transaction',
      };

      const mockTransaction: Partial<Transaction> = {
        id: transactionId,
        ...updateDto,
      };

      mockTransactionsService.updateUserTransaction.mockResolvedValue(
        mockTransaction,
      );

      const result = await controller.async(mockUser, transactionId, updateDto);

      expect(result).toBeDefined();
      expect(
        mockTransactionsService.updateUserTransaction,
      ).toHaveBeenCalledWith({
        dto: updateDto,
        user_id: mockUser.id,
        transaction_id: transactionId,
      });
    });
  });

  describe('remove', () => {
    it('should delete a transaction', async () => {
      const transactionId = 'trans-1';
      const mockTransaction: Partial<Transaction> = {
        id: transactionId,
        amount: 100,
      };

      mockTransactionsService.deleteUserTransaction.mockResolvedValue(
        mockTransaction,
      );

      const result = await controller.remove(mockUser, transactionId);

      expect(result).toBeDefined();
      expect(
        mockTransactionsService.deleteUserTransaction,
      ).toHaveBeenCalledWith({
        user_id: mockUser.id,
        transaction_id: transactionId,
      });
    });
  });
});
